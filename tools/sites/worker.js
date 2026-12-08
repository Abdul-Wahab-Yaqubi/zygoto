export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/' || url.pathname === '/index.html') {
      const splash = new URL('/splash.html', url).toString();
      return env.ASSETS.fetch(
        new Request(splash, { method: 'GET', headers: request.headers })
      );
    }
    return env.ASSETS.fetch(request);
  },
};
