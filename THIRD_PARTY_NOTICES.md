# XHSNoteNest 1.0.0 来源与许可

## 直接复用

[ValerieTse/RedCaChe](https://github.com/ValerieTse/RedCaChe) 使用 MIT 许可。Copyright (c) 2026 RedCache contributors。感谢原项目的整理与存储实现。

与本地保留的上游源码快照对照，extension/src/lib/ 下的 categories.js、extraction.js 和 selectors.js 内容一致。classifier.js、db.js 和 ingest.js 在上游基础上修改。为兼容原有本机资料，数据库名称沿用 redcache。以上归属说明覆盖本衍生项目中的上游部分，未随包分发上游图标。

上游完整许可见 [RedCache-MIT.txt](extension/licenses/RedCache-MIT.txt)。根目录和扩展目录均保留版权与 MIT 条款。新增代码也采用 MIT 许可。

## 实现参考

[themrv1ck/xiaohongshu-web-collection-organizing](https://github.com/themrv1ck/xiaohongshu-web-collection-organizing) 的可见列表读取、页面定位和整理流程曾用于参考。双方有共同网页选择器，例如 .note-item。为保留来源，随附原始 [LICENSE.txt](extension/licenses/collection-organizing-MIT.txt)，版权行按原文保留。

核对其 scripts 下 create_board、collect_new_note、extract_visible_items、classify_items、xhs_visible_ui、summarize_run_report、analyze_video_transcripts 七个 Python 文件。与扩展 JS、HTML、CSS 对照，忽略空白后未发现长度至少 22 字符的相同整行。未打包这些脚本或其运行依赖。该方法不能排除短片段、跨语言改写或未留记录的来源。

## 范围与权利

本次核查覆盖上述可定位的来源和发布目录。未发现其他随包分发的第三方库。核查未覆盖所有历史版本或所有曾浏览的项目。品牌图标由 AI 辅助生成，随项目按可授权范围提供。MIT 许可不授予第三方商标、用户原帖、图片或平台内容的权利，也不表示官方认可。