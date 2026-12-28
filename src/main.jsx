import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/index.css';

const params = new URLSearchParams(location.search);
const reviewScreen = params.get('review-screen');
const submissionSample = window.parent !== window && params.get('flow') === 'review' && params.get('submit-sample') === '1';
if (reviewScreen && window.parent !== window) {
	// Review and reveal phones also need the Home looks the journey adds to the phone (brand header, full-screen Order card, Home Punch Card).
	import('./experiment/home-templates.css');
	import('./experiment/loyaltyScheme.css');
	import('./prototype/reviewGallery.js').then(({ initReviewPhone }) => initReviewPhone(reviewScreen));
} else {
	createRoot(document.getElementById('root')).render(<App />);
	// Review comments (GitHub Issues). Mounted here, not in App, so prototype syncs never touch it.
	if (!submissionSample) import('./comments/index.js').then(({ initComments }) => initComments());
}
