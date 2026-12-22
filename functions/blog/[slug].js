export async function onRequestGet({request, env, next}) {
  const response = await next();
  if (response.status !== 404) return response;
  return env.ASSETS.fetch(new URL('/blog-shell', request.url));
}
