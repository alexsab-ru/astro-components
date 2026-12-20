export type ModelCard = {
	label: string;
	image: string;
	details: string;
	price?: number;
	colors: { id?: string; name: string; image: string; style?: string }[];
};

export type TStep = {
	id?: string;
	title?: string;
	description?: string;
	type?: 'radio' | 'checkbox';
	answerOptions?: string[];
	modelCards?: boolean;
	backgroundImageUrl?: string;
	backgroundPosition?: string;
	startButtonText?: string;
};
