// Always refuses, for the "Fail a request" example of the Popups page: an unknown address would answer with the app's
// page and status 200. The password in the answer shows that the popup details mask it.
export default defineEventHandler((event) => {
    setResponseStatus(event, 409);
    return { detail: 'Ime je zauzeto', password: 'TAJNA' };
});
