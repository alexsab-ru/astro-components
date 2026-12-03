from contextlib import redirect_stdout
from io import StringIO
import unittest

with redirect_stdout(StringIO()):
    from utils import process_description, process_friendly_url


class FeedMdxTests(unittest.TestCase):
    def test_emphasis_markers_across_paragraphs_remain_literal(self):
        html = process_description('**Спеццена<br/>Только сейчас.**<br/>Цена 1 руб.*')
        self.assertNotIn('*', html)
        self.assertIn('&#42;&#42;Спеццена', html)
        self.assertIn('сейчас.&#42;&#42;', html)
        self.assertIn('1 руб.&#42;', html)

    def test_html_emphasis_is_preserved(self):
        self.assertIn('<strong>Выгода</strong>', process_description('<strong>Выгода</strong>'))

    def test_exclamation_does_not_conflict_with_astro_slug(self):
        self.assertEqual(process_friendly_url('Volkswagen Taos Joy! Orange'), 'volkswagen-taos-joy-orange')

    def test_fragment_marker_does_not_enter_filename(self):
        self.assertEqual(process_friendly_url('LADA Granta #CLUB Black 2023'), 'lada-granta-club-black-2023')


if __name__ == '__main__':
    unittest.main()
