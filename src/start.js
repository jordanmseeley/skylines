// A shared link can choose a city and camera. Reject mismatched city/view pairs.
const params = new URLSearchParams(location.search);
const wanted = params.get('city');
const initialCity = Object.hasOwn(cities, wanted) ? wanted : 'den';
const wantedView = params.get('view');
const initialView = angles[wantedView]?.id === initialCity ? wantedView : '';
run(false);
draw(t);
selectCity(initialCity, initialView);
requestAnimationFrame(ambient);
