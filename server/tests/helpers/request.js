// Дархости воқеии HTTP ба барномаи Express, бе база.
export async function request(app, method, path, body) {
  const server = app.listen(0, "127.0.0.1");
  try {
    await new Promise((resolve, reject) =>
      server.once("listening", resolve).once("error", reject),
    );
    const res = await fetch(
      `http://127.0.0.1:${server.address().port}${path}`,
      {
        method,
        headers:
          body === undefined ? {} : { "content-type": "application/json" },
        body:
          body === undefined || typeof body === "string"
            ? body
            : JSON.stringify(body),
      },
    );
    return {
      statusCode: res.status,
      headers: res.headers,
      body: await res.json(),
    };
  } finally {
    server.close();
    server.closeAllConnections();
  }
}
