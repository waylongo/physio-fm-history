# 生理基础模型 · 思想年谱

按时间梳理 2019–2026 年生理基础模型的公开进展，附原文链接和编者解读。[在线阅读](https://waylongo.github.io/physio-fm-history/)

## 本地预览

在仓库根目录运行以下命令，然后打开 <http://localhost:8000/>。

```bash
python3 -m http.server 8000
```

## 更新数据

- [`data/entries.json`](data/entries.json) 保存年谱条目和原文链接。
- [`data/meta.json`](data/meta.json) 定义年谱的时期、分类和导读。
- [`data/sources-extra.json`](data/sources-extra.json) 收录未列入年谱的补充来源。

编辑 JSON 后，从仓库根目录运行校验。

```bash
python3 scripts/validate.py
```

如需检查私有关键词，将词表存放在仓库外，并在运行校验时用 `PRIVATE_TERMS` 指定其路径。
