interface Env {
  AWS_API_BASE_URL: string;
}

export const onRequest: PagesFunction<Env> = async (context) => {
  const upstream = new URL(context.request.url);
  const base = new URL(context.env.AWS_API_BASE_URL);
  upstream.protocol = base.protocol;
  upstream.host = base.host;
  upstream.pathname = `${base.pathname.replace(/\/$/, "")}${upstream.pathname}`;

  const headers = new Headers(context.request.headers);
  headers.delete("cf-connecting-ip");
  headers.delete("x-forwarded-for");
  headers.set("x-forwarded-host", new URL(context.request.url).host);

  return fetch(
    new Request(upstream, {
      method: context.request.method,
      headers,
      body:
        context.request.method === "GET" || context.request.method === "HEAD"
          ? undefined
          : context.request.body,
      redirect: "manual",
    }),
  );
};
