import assert from "node:assert/strict";
import test from "node:test";

import { htmlToPlainText } from "./safe-content.js";

test("keeps readable text and structural line breaks", () => {
  assert.equal(
    htmlToPlainText("<p>Hello &amp; welcome</p><p>Next<br>line</p>"),
    "Hello & welcome\nNext\nline"
  );
});

test("removes script, style, and template content", () => {
  assert.equal(
    htmlToPlainText(
      "Safe<script>alert('x')</script><style>body{display:none}</style><template>hidden</template>"
    ),
    "Safe"
  );
});

test("strips event-handler attributes while retaining visible text", () => {
  const output = htmlToPlainText('<img src=x onerror="alert(1)"><b onclick="steal()">Visible</b>');

  assert.equal(output, "Visible");
  assert.doesNotMatch(output, /onerror|onclick|alert|steal/i);
});

test("strips javascript URLs while retaining link labels", () => {
  const output = htmlToPlainText('<a href="javascript:alert(1)">Open notice</a>');

  assert.equal(output, "Open notice");
  assert.doesNotMatch(output, /javascript:|alert/i);
});

test("strips entity-encoded executable markup", () => {
  const output = htmlToPlainText(
    "&lt;img src=x onerror=&quot;alert(1)&quot;&gt;Message"
  );

  assert.equal(output, "Message");
  assert.doesNotMatch(output, /onerror|alert/i);
});

test("leaves invalid numeric entities harmless instead of throwing", () => {
  assert.equal(htmlToPlainText("Notice: &#99999999;"), "Notice: &#99999999;");
});
