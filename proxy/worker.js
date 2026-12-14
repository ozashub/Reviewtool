const routes = {
  'POST /v1/responses': 'https://api.openai.com/v1/responses',
  'GET /pricing.md': 'https://developers.openai.com/api/docs/pricing.md',
};

export default {
  fetch(request) {
    const { pathname } = new URL(request.url);
    const target = routes[`${request.method} ${pathname}`];

    if (!target) {
      return new Response('Not found', { status: 404 });
    }

    // Cookies and any other client headers stop here.
    const headers = new Headers();

    for (const name of ['authorization', 'content-type']) {
      const value = request.headers.get(name);

      if (value) {
        headers.set(name, value);
      }
    }

    return fetch(target, {
      method: request.method,
      headers,
      body: request.body,
    });
  },
};
