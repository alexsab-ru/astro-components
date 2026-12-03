"""Mixed inventory regressions. CLI writes and network stubs stay in a temporary site."""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
import xml.etree.ElementTree as ET
from contextlib import redirect_stdout
from io import StringIO
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

import yaml

original_cwd = Path.cwd()
with tempfile.TemporaryDirectory() as import_dir:
    try:
        os.chdir(import_dir)
        with redirect_stdout(StringIO()):
            import utils
            import update_cars
    finally:
        os.chdir(original_cwd)


def ad(vin, condition='Новые', price=5000000, mileage=None):
    root = ET.fromstring('''<Ad><Make>Haval</Make><Model>H9</Model><Year>2026</Year>
        <Modification>2.0 AT</Modification><Color>Белый</Color><BodyType>Внедорожник</BodyType>
        <Availability>В наличии</Availability><Generation>II</Generation><Doors>5</Doors>
        <Owners>2</Owners><PTS>Оригинал</PTS><Accident>Не битый</Accident>
        <RegInRussia>На учете в РФ</RegInRussia><OnOrder>Нет</OnOrder>
        <CreditDiscount>100000</CreditDiscount><MaxDiscount>200000</MaxDiscount>
        <ClimateControl>Климат-контроль</ClimateControl>
        <Airbags><Option>Фронтальные</Option><Option>Боковые</Option></Airbags>
        <Images><Image url="https://example.invalid/real-car.jpg"/></Images></Ad>''')
    for key, value in (('VIN', vin), ('CarType', condition), ('Price', price), ('Kilometrage', mileage)):
        if value is not None:
            ET.SubElement(root, key).text = str(value)
    return root


class InventoryConditionsTests(unittest.TestCase):
    def setUp(self):
        self.enterContext(patch.dict(os.environ, {}, clear=True))
        self.enterContext(patch.object(utils, '_load_dotenv_file', return_value={}))
        self.env_json = self.enterContext(patch.object(utils, '_load_env_json', return_value={}))
        self.enterContext(patch.object(update_cars, 'get_model_info', return_value=None))
        with redirect_stdout(StringIO()):
            self.processor = update_cars.CarProcessor()
        self.processor.update_source_type('ads_ad')

    def test_ads_fields_nested_equipment_and_normalized_xml_round_trip(self):
        data = self.processor.extract_car_data(ad('USED-1', 'С пробегом', mileage=123456))
        for key, value in (('condition', 'С пробегом'), ('run', '123456'), ('owners', '2'),
                           ('pts_type', 'Оригинал'), ('accident', 'Не битый'),
                           ('generation_name', 'II'), ('doors', '5'), ('credit_discount', '100000')):
            self.assertEqual(data[key], value)
        self.assertEqual(data['equipment_groups'][1]['items'], ['Фронтальные', 'Боковые'])
        xml = self.processor.create_car_element(data)
        self.processor.update_source_type('data_cars_car')
        again = self.processor.extract_car_data(xml)
        for key in ('condition', 'run', 'owners', 'pts_type', 'generation_name', 'equipment_groups'):
            self.assertEqual(again[key], data[key])

    def test_old_run_tag_and_explicit_condition_priority(self):
        car = ad('OLD', mileage=None)
        ET.SubElement(car, 'run').text = '42'
        self.assertEqual(self.processor.extract_car_data(car)['run'], '42')
        self.assertEqual(utils.car_condition('Новые', 'used'), 'new')
        self.assertEqual(utils.car_condition('С пробегом', 'new'), 'used')
        self.assertEqual(utils.car_condition('', 'used'), 'used')
        self.assertEqual(utils.car_condition('', 'new'), 'new')

    def test_complectation_hash_is_not_a_url_fragment(self):
        self.assertEqual(utils.process_friendly_url('Lada Granta #CLUB'), 'lada-granta-club')

    def test_grouping_setting_uses_standard_env_precedence(self):
        self.env_json.return_value = {'DEALER_CARS_GROUPING': False}
        with redirect_stdout(StringIO()):
            self.assertFalse(update_cars.CarProcessor().group_cars)
            with patch.dict(os.environ, {'DEALER_CARS_GROUPING': 'true'}):
                self.assertTrue(update_cars.CarProcessor().group_cars)
            with patch.object(utils, '_load_dotenv_file', return_value={'DEALER_CARS_GROUPING': 'false'}):
                self.env_json.return_value = {'DEALER_CARS_GROUPING': True}
                self.assertFalse(update_cars.CarProcessor().group_cars)

    def test_used_photos_remain_real_in_skip_mode_and_no_photo_has_no_model_fallback(self):
        config = {'skip_thumbs': True, 'skip_check_thumb': True, 'category_type': 'new'}
        with patch.object(utils, '_get_color_fallback_image', side_effect=AssertionError('Used model placeholder')):
            for condition in ('used', 'С пробегом'):
                data = {'condition': condition}
                utils._apply_car_images_to_data(data, ['https://example.invalid/real.jpg'], 'used', [], config, 'USED')
                self.assertEqual(data['image'], 'https://example.invalid/real.jpg')
                self.assertEqual(data['thumbs'], [])
                data = {'condition': condition}
                utils._apply_car_images_to_data(data, [], 'used', [], config, 'USED')
                self.assertEqual(data['image'], '')
                config['skip_thumbs'] = False
                utils._apply_car_images_to_data(data, [], 'used', [], config, 'USED')
                self.assertEqual(data['image'], '')
                config['skip_thumbs'] = True

    def test_used_photo_mirror_category_does_not_follow_the_new_feed_directory(self):
        import image_mirror
        data = {'condition': 'used'}
        config = {'mirror_images': True, 'skip_thumbs': False, 'category_type': 'new',
                  'domain': 'example.test', 'skip_check_thumb': True}
        result = SimpleNamespace(images=['https://example.invalid/real.jpg'], image_sets=[],
                                 image='https://example.invalid/real.jpg', thumbs=[])
        with patch.object(image_mirror, 'ImageMirror') as mirror:
            mirror.return_value.mirror_car_images.return_value = result
            utils._apply_car_images_to_data(data, result.images, 'used', [], config, 'USED')
            self.assertEqual(mirror.call_args.args[0].category, 'used')


class MixedInventoryCliTests(unittest.TestCase):
    def test_grouping_urls_prices_and_legacy_used_destination(self):
        scripts = Path(__file__).resolve().parent
        with tempfile.TemporaryDirectory() as tmp:
            cwd = Path(tmp)
            isolated = cwd / '.github/scripts'
            isolated.mkdir(parents=True)
            for name in ('config.py', 'utils.py', 'update_cars.py', 'image_mirror.py',
                         'car_feed_exports.py', 'car_feed_exports.json'):
                shutil.copyfile(scripts / name, isolated / name)
            site = cwd / 'src/data/site'
            site.mkdir(parents=True)
            (site / 'settings.json').write_text(json.dumps({'legal_city': 'Тест', 'legal_city_where': 'Тесте'}))
            models = cwd / 'src/data/common/brands/haval/models'
            models.mkdir(parents=True)
            (models / 'h9.json').write_text(json.dumps({
                'brand': {'id': 'haval', 'name': 'Haval'}, 'name': 'H9',
                'colors': [{'id': 'white', 'name': 'Белый', 'image': 'https://example.invalid/new-model.webp'}],
            }))
            fixture = cwd / 'fixture.xml'
            cars = [ad('NEW-1'), ad('NEW-2'), ad('USED-1', 'С пробегом', 1000000, 80000),
                    ad('USED-2', 'С пробегом', 1200000, 0)]

            def write_feed():
                root = ET.Element('Ads')
                root.extend(cars)
                ET.ElementTree(root).write(fixture, encoding='utf-8')

            def run(grouping=True, auto=False, used_path=False):
                (site / 'env.json').write_text(json.dumps({'DEALER_CARS_GROUPING': grouping}))
                command = [sys.executable, str(isolated / 'update_cars.py'), '--skip_thumbs', '--domain', 'example.test']
                if auto:
                    feed_dir = cwd / 'tmp/feeds/new/ads_ad'
                    feed_dir.mkdir(parents=True, exist_ok=True)
                    shutil.copyfile(fixture, feed_dir / 'cars.xml')
                    command += ['--auto_scan']
                else:
                    command += ['--source_type', 'ads_ad', '--input_file', str(fixture)]
                    if used_path:
                        command += ['--cars_dir', 'src/content/used_cars', '--temp_cars_dir', 'tmp/content/used_cars',
                                    '--output_path', 'public/used_cars.xml', '--path_car_page', '/used_cars/']
                result = subprocess.run(command, cwd=cwd, env={'PATH': os.environ['PATH'], 'PYTHONDONTWRITEBYTECODE': '1'},
                                        text=True, capture_output=True, timeout=30)
                self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
                collection = 'used_cars' if used_path else 'cars'
                return {p.stem: yaml.safe_load(p.read_text().split('---', 2)[1])
                        for p in (cwd / f'src/content/{collection}').glob('*.mdx')}

            write_feed()
            grouped = run()
            self.assertEqual(len(grouped), 3)
            new_slug = next(slug for slug, data in grouped.items() if data['condition'] == 'new')
            self.assertEqual(new_slug, 'haval-h9-20-at-white-2026')
            self.assertEqual(grouped[new_slug]['total'], 2)
            used_slugs = {slug for slug in grouped if '-used-' in slug}
            self.assertEqual(len(used_slugs), 2)
            for slug in used_slugs:
                self.assertEqual(grouped[slug]['total'], 1)
                self.assertEqual(grouped[slug]['image'], 'https://example.invalid/real-car.jpg')
                self.assertNotIn(grouped[slug]['vin'].lower(), slug)
            prices = json.loads((cwd / 'src/data/dealer-models_cars_price.json').read_text())
            self.assertEqual(prices[0]['price'], 4800000)
            # Price, mileage and feed ordering cannot change individual identity.
            cars.reverse()
            cars[0].find('Kilometrage').text = '99999'
            cars[0].find('Price').text = '900000'
            write_feed()
            ungrouped = run(False)
            self.assertEqual(len(ungrouped), 4)
            self.assertEqual({slug for slug in ungrouped if '-used-' in slug}, used_slugs)
            self.assertEqual(len([slug for slug in ungrouped if '-stock-' in slug]), 2)
            self.assertEqual(run(False, auto=True), ungrouped)
            legacy = run(False, used_path=True)
            self.assertEqual(len(legacy), 4)
            self.assertTrue(all('/used_cars/' in row['url'] for row in legacy.values()))
            # Used-only runs must emit no new-model price placeholders.
            cars[:] = [car for car in cars if car.findtext('CarType') == 'С пробегом']
            write_feed()
            self.assertEqual(len(run()), 2)
            self.assertEqual(json.loads((cwd / 'src/data/dealer-models_cars_price.json').read_text()), [])


if __name__ == '__main__':
    unittest.main()
