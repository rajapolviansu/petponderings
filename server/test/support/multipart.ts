export const buildMultipartUpload = (options: { filename: string; mimeType: string; data: Buffer }) => {
  const boundary = `testboundary${Math.random().toString(16).slice(2)}`

  const body = Buffer.concat([
    Buffer.from(
      `--${boundary}\r\n` +
        `Content-Disposition: form-data; name="file"; filename="${options.filename}"\r\n` +
        `Content-Type: ${options.mimeType}\r\n\r\n`
    ),
    options.data,
    Buffer.from(`\r\n--${boundary}--\r\n`),
  ])

  return { body, headers: { "content-type": `multipart/form-data; boundary=${boundary}` } }
}
