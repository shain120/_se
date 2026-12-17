# Architecture notes

## Separation of concerns

CLI handles parsing, body loading, redirect policy and exit codes. The transport owns sockets and TLS; the protocol layer owns wire serialization and message framing. Tests use local sockets or BytesIO for repeatability. The server in examples is only for demonstrations, not a production service.

## Data path

1. Parse the URL, validate method/header values, choose the port.
2. Create a TCP socket (OS name resolution), optionally wrap it with verified TLS.
3. Serialize request line and headers with CRLF, append body and send all bytes.
4. Read the status line and header lines; enforce header count and line bounds.
5. Determine the framing, read at most 65536 bytes per output iteration, close the connection.

## Framing state

| State | Transition |
|---|---|
| Header | Read status and fields; select no body, fixed length, chunked, EOF |
| Fixed length | Decrease remaining length until zero; premature EOF is an error |
| Chunk size | Parse hex; zero leads to trailers |
| Chunk data | Read up to remaining bytes; verify CRLF at chunk boundary |
| Trailers | Read bounded header block then finish |
| EOF | Read until peer closes |

For HTTPS the TLS handshake and cryptographic primitives come from the standard ssl module, not the project itself. No insecure verification bypass is provided. The client does not support protocol upgrades or multiple transfer codings. RFC reference: https://www.rfc-editor.org/rfc/rfc9112.html .
