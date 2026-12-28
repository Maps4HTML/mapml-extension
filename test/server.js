const http = require("http");
const fs = require("fs");
const path = require("path");

const server = http.createServer((req, res) => {
  let match = __dirname.match("(\\/|\\\\)test")[0];
  let url = new URL(req.url, "http://localhost");
  let filePath = path.join(__dirname.replace(match, ""), url.pathname);
  let isJS = url.pathname.slice(-2) === "js";
  let isMapML = url.pathname.slice(-5) === "mapml";
  // ?alt=xml serves a MapML document as application/xml, as MapML services do
  let isXML = url.searchParams.get("alt") === "xml";
  if (fs.existsSync(filePath)) {
    let file = fs.readFileSync(filePath, 'utf-8');
    if (isJS) res.setHeader("Content-Type", "text/javascript");
    else if (isXML) res.setHeader("Content-Type", "application/xml");
    else if(isMapML) res.setHeader("Content-Type", "text/mapml");
    res.write(file);
    console.log(`200 - ${req.url}`);
  } else {
    res.writeHead(404);
    console.log(`404 - ${req.url}`);
  }
  res.end();
});

server.listen(30002);

console.log("Test server started.");
