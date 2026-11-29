// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { clipboardText, htmlToText } from "../../../src/ui/clipboard";

describe("htmlToText", () => {
  it("puts each block in its own paragraph", () => {
    expect(htmlToText("<h2>Title</h2><p>One two.</p><div>Three</div>")).toBe(
      "Title\n\nOne two.\n\nThree",
    );
  });
  it("numbers the items of an ordered list", () => {
    expect(
      htmlToText("<p>Ways:</p><ol><li>First</li><li>Second</li></ol>"),
    ).toBe("Ways:\n\n1. First\n\n2. Second");
  });
  it("starts an ordered list where its start attribute says", () => {
    expect(htmlToText('<ol start="4"><li>a</li><li>b</li></ol>')).toBe(
      "4. a\n\n5. b",
    );
  });
  it("follows an item's own value", () => {
    expect(
      htmlToText('<ol><li>a</li><li value="7">b</li><li>c</li></ol>'),
    ).toBe("1. a\n\n7. b\n\n8. c");
  });
  it("counts a reversed list down", () => {
    expect(htmlToText("<ol reversed><li>a</li><li>b</li><li>c</li></ol>")).toBe(
      "3. a\n\n2. b\n\n1. c",
    );
  });
  it("puts a bullet before the items of an unordered list", () => {
    expect(htmlToText("<ul><li>a b</li><li>c</li></ul>")).toBe("• a b\n\n• c");
  });
  it("marks only the first paragraph of an item", () => {
    expect(
      htmlToText("<ol><li><p>One</p><p>More</p></li><li><p>Two</p></li></ol>"),
    ).toBe("1. One\n\nMore\n\n2. Two");
  });
  it("gives nested items their own paragraphs and numbering", () => {
    expect(
      htmlToText(
        "<ol><li>Outer<ul><li>in a</li><li>in b</li></ul></li><li>Next</li></ol>",
      ),
    ).toBe("1. Outer\n\n• in a\n\n• in b\n\n2. Next");
  });
  it("keeps inline formatting inside its paragraph", () => {
    expect(
      htmlToText(
        '<p><strong>Bold lead.</strong> Then <a href="x">a link</a>,\n   and <em>more</em>.</p>',
      ),
    ).toBe("Bold lead. Then a link, and more.");
  });
  it("turns a line break into a new line", () => {
    expect(htmlToText("<p>one<br>two</p>")).toBe("one\ntwo");
  });
  it("keeps the lines of preformatted text", () => {
    expect(htmlToText("<pre>a  b\nc</pre>")).toBe("a b\nc");
    expect(htmlToText('<div style="white-space: pre-wrap">x\ny</div>')).toBe(
      "x\ny",
    );
  });
  it("puts each table row in its own paragraph, cells apart", () => {
    expect(
      htmlToText(
        "<table><tr><th>Name</th><th>Age</th></tr><tr><td>Al</td><td>3</td></tr></table>",
      ),
    ).toBe("Name Age\n\nAl 3");
  });
  it("leaves out scripts, styles, comments and hidden parts", () => {
    expect(
      htmlToText(
        '<html><head><meta charset="utf-8"><style>p{color:red}</style><title>T</title></head>' +
          "<body><!--StartFragment--><p>Seen</p><script>var x = 1;</script>" +
          '<p hidden>no</p><span style="display:none">no</span><!--EndFragment--></body></html>',
      ),
    ).toBe("Seen");
  });
  it("returns nothing when there is no text", () => {
    expect(htmlToText('<img src="x.png" alt="A picture">')).toBe("");
    expect(htmlToText("")).toBe("");
  });
});

describe("clipboardText", () => {
  it("prefers the formatted copy when it has one", () => {
    expect(
      clipboardText(
        "<ol><li>One way</li><li>Another</li></ol>",
        "One way\nAnother",
      ),
    ).toBe("1. One way\n\n2. Another");
  });
  it("uses the plain copy when there is no formatted one", () => {
    expect(clipboardText("", "a\nb")).toBe("a\nb");
  });
  it("uses the plain copy when the formatted one has lost words", () => {
    expect(clipboardText('<img src="x.png">', "a b c")).toBe("a b c");
    expect(clipboardText("<p>one two</p>", "one two three four five six")).toBe(
      "one two three four five six",
    );
  });
});
