const SITE_ROOTS = ['/products', '/solutions', '/services', '/learning', '/about', '/careers', '/news', '/contact'];

function isSiteRoute(pathname) {
  return SITE_ROOTS.some(root => pathname === root || pathname.startsWith(`${root}/`));
}

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const pathname = url.pathname;

  if (pathname.startsWith('/api/')) return context.next();

  if (pathname === '/admin' || pathname === '/admin/' || pathname === '/admin.html') {
    const assetUrl = new URL('/admin/index.html', url);
    return context.env.ASSETS.fetch(new Request(assetUrl, context.request));
  }

  if (isSiteRoute(pathname)) {
    const assetUrl = new URL('/site.html', url);
    return context.env.ASSETS.fetch(new Request(assetUrl, context.request));
  }

  return context.next();
}
