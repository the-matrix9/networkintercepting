import json
import shlex
from urllib.parse import urlencode

from app.db.models import CapturedRequest

SUPPORTED_LANGUAGES = [
    "curl", "python-requests", "python-httpx", "javascript-fetch", "javascript-axios",
    "node-https", "node-fetch", "go", "java", "php-curl", "ruby", "csharp", "rust",
    "kotlin", "swift",
]


def _skip_header(name: str) -> bool:
    n = name.lower()
    return n in (
        "content-length", "host", ":method", ":path", ":scheme", ":authority",
    )


def _clean_headers(headers: dict) -> dict:
    return {k: v for k, v in headers.items() if not _skip_header(k)}


def _body_json_or_none(req: CapturedRequest):
    if not req.request_body or req.request_body_is_base64:
        return None
    try:
        return json.loads(req.request_body)
    except Exception:
        return None


def generate(req: CapturedRequest, language: str) -> str:
    headers = _clean_headers(req.request_headers or {})
    body = req.request_body if not req.request_body_is_base64 else None
    json_body = _body_json_or_none(req)

    generators = {
        "curl": _gen_curl,
        "python-requests": _gen_python_requests,
        "python-httpx": _gen_python_httpx,
        "javascript-fetch": _gen_js_fetch,
        "javascript-axios": _gen_js_axios,
        "node-https": _gen_node_https,
        "node-fetch": _gen_js_fetch,
        "go": _gen_go,
        "java": _gen_java,
        "php-curl": _gen_php_curl,
        "ruby": _gen_ruby,
        "csharp": _gen_csharp,
        "rust": _gen_rust,
        "kotlin": _gen_kotlin,
        "swift": _gen_swift,
    }
    fn = generators.get(language)
    if not fn:
        raise ValueError(f"Unsupported language: {language}")
    return fn(req, headers, body, json_body)


def _gen_curl(req, headers, body, json_body) -> str:
    lines = [f"curl -X {req.method} {shlex.quote(req.url)}"]
    for k, v in headers.items():
        lines.append(f"-H {shlex.quote(f'{k}: {v}')}")
    if body:
        lines.append(f"--data-raw {shlex.quote(body)}")
    return " \\\n  ".join(lines)


def _gen_python_requests(req, headers, body, json_body) -> str:
    lines = ["import requests", "", f'url = "{req.url}"',
              f"headers = {json.dumps(headers, indent=4)}"]
    if json_body is not None:
        lines.append(f"payload = {json.dumps(json_body, indent=4)}")
        lines.append(f'response = requests.request("{req.method}", url, headers=headers, json=payload)')
    elif body:
        lines.append(f"payload = {body!r}")
        lines.append(f'response = requests.request("{req.method}", url, headers=headers, data=payload)')
    else:
        lines.append(f'response = requests.request("{req.method}", url, headers=headers)')
    lines += ["", "print(response.status_code)", "print(response.text)"]
    return "\n".join(lines)


def _gen_python_httpx(req, headers, body, json_body) -> str:
    lines = ["import httpx", "", f'url = "{req.url}"',
              f"headers = {json.dumps(headers, indent=4)}"]
    if json_body is not None:
        lines.append(f"payload = {json.dumps(json_body, indent=4)}")
        lines.append(f'response = httpx.request("{req.method}", url, headers=headers, json=payload)')
    elif body:
        lines.append(f"payload = {body!r}")
        lines.append(f'response = httpx.request("{req.method}", url, headers=headers, content=payload)')
    else:
        lines.append(f'response = httpx.request("{req.method}", url, headers=headers)')
    lines += ["", "print(response.status_code)", "print(response.text)"]
    return "\n".join(lines)


def _gen_js_fetch(req, headers, body, json_body) -> str:
    opts = {"method": req.method, "headers": headers}
    body_line = ""
    if json_body is not None:
        body_line = f"  body: JSON.stringify({json.dumps(json_body)}),\n"
    elif body:
        body_line = f"  body: {json.dumps(body)},\n"
    return (
        f'fetch("{req.url}", {{\n'
        f'  method: "{req.method}",\n'
        f'  headers: {json.dumps(headers, indent=2)},\n'
        f"{body_line}"
        "})\n"
        "  .then(async (res) => {\n"
        "    console.log(res.status);\n"
        "    console.log(await res.text());\n"
        "  });"
    )


def _gen_js_axios(req, headers, body, json_body) -> str:
    data_arg = "undefined"
    if json_body is not None:
        data_arg = json.dumps(json_body)
    elif body:
        data_arg = json.dumps(body)
    return (
        'const axios = require("axios");\n\n'
        f'axios({{\n'
        f'  method: "{req.method.lower()}",\n'
        f'  url: "{req.url}",\n'
        f'  headers: {json.dumps(headers, indent=2)},\n'
        f'  data: {data_arg},\n'
        "})\n"
        "  .then((res) => console.log(res.status, res.data))\n"
        "  .catch((err) => console.error(err));"
    )


def _gen_node_https(req, headers, body, json_body) -> str:
    payload = json.dumps(json_body) if json_body is not None else (body or "")
    return (
        'const https = require("https");\n\n'
        f'const url = new URL("{req.url}");\n'
        "const options = {\n"
        "  hostname: url.hostname,\n"
        "  path: url.pathname + url.search,\n"
        f'  method: "{req.method}",\n'
        f"  headers: {json.dumps(headers, indent=2)},\n"
        "};\n\n"
        "const request = https.request(options, (res) => {\n"
        "  let data = \"\";\n"
        '  res.on("data", (chunk) => (data += chunk));\n'
        '  res.on("end", () => console.log(res.statusCode, data));\n'
        "});\n\n"
        f"request.write({json.dumps(payload)});\n"
        "request.end();"
    )


def _gen_go(req, headers, body, json_body) -> str:
    payload = json.dumps(json_body) if json_body is not None else (body or "")
    header_lines = "\n".join(
        f'\treq.Header.Set("{k}", "{v}")' for k, v in headers.items()
    )
    return f'''package main

import (
\t"bytes"
\t"fmt"
\t"io"
\t"net/http"
)

func main() {{
\tpayload := []byte({json.dumps(payload)})
\treq, _ := http.NewRequest("{req.method}", "{req.url}", bytes.NewBuffer(payload))
{header_lines}

\tclient := &http.Client{{}}
\tresp, err := client.Do(req)
\tif err != nil {{
\t\tpanic(err)
\t}}
\tdefer resp.Body.Close()

\tbody, _ := io.ReadAll(resp.Body)
\tfmt.Println(resp.StatusCode, string(body))
}}
'''


def _gen_java(req, headers, body, json_body) -> str:
    payload = json.dumps(json_body) if json_body is not None else (body or "")
    header_lines = "\n".join(
        f'                .header("{k}", "{v}")' for k, v in headers.items()
    )
    return f'''import java.net.http.*;
import java.net.URI;

public class ApiRequest {{
    public static void main(String[] args) throws Exception {{
        HttpClient client = HttpClient.newHttpClient();
        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create("{req.url}"))
{header_lines}
                .method("{req.method}", HttpRequest.BodyPublishers.ofString({json.dumps(payload)}))
                .build();

        HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());
        System.out.println(response.statusCode());
        System.out.println(response.body());
    }}
}}
'''


def _gen_php_curl(req, headers, body, json_body) -> str:
    payload = json.dumps(json_body) if json_body is not None else (body or "")
    header_php = ",\n    ".join(f'"{k}: {v}"' for k, v in headers.items())
    return f'''<?php
$ch = curl_init();

curl_setopt($ch, CURLOPT_URL, "{req.url}");
curl_setopt($ch, CURLOPT_CUSTOMREQUEST, "{req.method}");
curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
curl_setopt($ch, CURLOPT_HTTPHEADER, [
    {header_php}
]);
curl_setopt($ch, CURLOPT_POSTFIELDS, {json.dumps(payload)});

$response = curl_exec($ch);
echo curl_getinfo($ch, CURLINFO_HTTP_CODE) . "\\n";
echo $response;
curl_close($ch);
'''


def _gen_ruby(req, headers, body, json_body) -> str:
    payload = json.dumps(json_body) if json_body is not None else (body or "")
    header_lines = "\n".join(f'request["{k}"] = "{v}"' for k, v in headers.items())
    return f'''require "net/http"
require "uri"

uri = URI("{req.url}")
http = Net::HTTP.new(uri.host, uri.port)
http.use_ssl = (uri.scheme == "https")

request = Net::HTTP::{req.method.capitalize}.new(uri)
{header_lines}
request.body = {json.dumps(payload)}

response = http.request(request)
puts response.code
puts response.body
'''


def _gen_csharp(req, headers, body, json_body) -> str:
    payload = json.dumps(json_body) if json_body is not None else (body or "")
    header_lines = "\n".join(
        f'request.Headers.Add("{k}", "{v}");' for k, v in headers.items()
    )
    return f'''using System;
using System.Net.Http;
using System.Text;
using System.Threading.Tasks;

class Program
{{
    static async Task Main()
    {{
        var client = new HttpClient();
        var request = new HttpRequestMessage(new HttpMethod("{req.method}"), "{req.url}");
{header_lines}
        request.Content = new StringContent({json.dumps(payload)}, Encoding.UTF8);

        var response = await client.SendAsync(request);
        Console.WriteLine((int)response.StatusCode);
        Console.WriteLine(await response.Content.ReadAsStringAsync());
    }}
}}
'''


def _gen_rust(req, headers, body, json_body) -> str:
    payload = json.dumps(json_body) if json_body is not None else (body or "")
    header_lines = "\n".join(
        f'        .header("{k}", "{v}")' for k, v in headers.items()
    )
    return f'''use reqwest::Client;

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {{
    let client = Client::new();
    let response = client
        .request(reqwest::Method::from_bytes(b"{req.method}")?, "{req.url}")
{header_lines}
        .body({json.dumps(payload)})
        .send()
        .await?;

    println!("{{}}", response.status());
    println!("{{}}", response.text().await?);
    Ok(())
}}
'''


def _gen_kotlin(req, headers, body, json_body) -> str:
    payload = json.dumps(json_body) if json_body is not None else (body or "")
    header_lines = "\n".join(f'        .addHeader("{k}", "{v}")' for k, v in headers.items())
    return f'''import okhttp3.*

fun main() {{
    val client = OkHttpClient()
    val body = {json.dumps(payload)}.toRequestBody()

    val request = Request.Builder()
        .url("{req.url}")
        .method("{req.method}", body)
{header_lines}
        .build()

    client.newCall(request).execute().use {{ response ->
        println(response.code)
        println(response.body?.string())
    }}
}}
'''


def _gen_swift(req, headers, body, json_body) -> str:
    payload = json.dumps(json_body) if json_body is not None else (body or "")
    header_lines = "\n".join(
        f'request.setValue("{v}", forHTTPHeaderField: "{k}")' for k, v in headers.items()
    )
    return f'''import Foundation

var request = URLRequest(url: URL(string: "{req.url}")!)
request.httpMethod = "{req.method}"
{header_lines}
request.httpBody = {json.dumps(payload)}.data(using: .utf8)

let task = URLSession.shared.dataTask(with: request) {{ data, response, error in
    if let httpResponse = response as? HTTPURLResponse {{
        print(httpResponse.statusCode)
    }}
    if let data = data, let text = String(data: data, encoding: .utf8) {{
        print(text)
    }}
}}
task.resume()
'''
