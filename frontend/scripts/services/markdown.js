/* 在手机本地解析 Markdown，原始 HTML 作为普通文字，图片和链接只保留说明 */
var markdownParser = null;

/* 不把菜谱和同步来的文字直接拼进网页，也不自动下载外部图片 */
function getMarkdownParser() {
  if (!markdownParser) {
    markdownParser = window.markdownit({ html: false, breaks: true, linkify: false });
    markdownParser.renderer.rules.image = imageDescription;
    markdownParser.renderer.rules.link_open = openLinkLabel;
    markdownParser.renderer.rules.link_close = closeLinkLabel;
  }
  return markdownParser;
}

/* 图片使用经过转义的替代文字，离线也能读到说明 */
function imageDescription(tokens, index) {
  return markdownParser.utils.escapeHtml(tokens[index].content);
}

/* 保留链接的可读文字，避免点菜名或食材时跳出应用 */
function openLinkLabel() {
  return '<span class="md-link">';
}

/* 结束链接文字的样式范围 */
function closeLinkLabel() {
  return "</span>";
}

/* 普通文字无需解析，减少浏览长菜谱列表时的工作量 */
function hasMarkdown(value) {
  return typeof value === "string" && /[\n\r*_`~#>\[\]\\|&]|^\s*(?:[-+]|\d+\.)\s/.test(value);
}

/* 提取文本用于食材编号、搜谱、口味判断和计时，原稿单独保存 */
function markdownText(value) {
  var text = String(value || "").trim();
  if (!hasMarkdown(text)) {
    return text;
  }
  var tokens = getMarkdownParser().parse(text, {});
  var lines = [];
  for (var block of tokens) {
    if (block.type === "inline") {
      var line = "";
      for (var token of block.children) {
        if (token.type === "softbreak" || token.type === "hardbreak") {
          line = line + "\n";
        } else {
          line = line + token.content;
        }
      }
      lines.push(line);
    } else if (block.type === "fence" || block.type === "code_block") {
      lines.push(block.content);
    }
  }
  return lines.join("\n").trim();
}

/* 只在确实有排版时增加一个原稿字段，普通菜谱保持原样 */
function storeMarkdown(item, field, source) {
  var text = String(source || "").trim();
  var original = field + "Markdown";
  if (text && text !== item[field] && hasMarkdown(text)) {
    item[original] = text;
  } else {
    delete item[original];
  }
}

/* 尺寸较小的标签使用行内样式，正文支持小标题、列表、引用和表格 */
function createMarkdownText() {
  /* 所有富文本都经同一个解析器生成 */
  function renderText() {
    var parser = getMarkdownParser();
    var text = String(this.text || "");
    if (this.inline) {
      return parser.renderInline(text);
    }
    return parser.render(text);
  }

  return {
    template: "#markdown-text-template",
    inheritAttrs: false,
    props: { text: String, inline: Boolean, preview: Boolean },
    computed: { rendered: renderText },
    methods: { hasMarkdown: hasMarkdown }
  };
}
