#!/usr/bin/env python3
"""Check the timeline and its reading links before publication."""
import json
import os
import re
import sys
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
PERIOD_DATES = r"(\d{4}\.(?:0[1-9]|1[0-2])) — (\d{4}\.(?:0[1-9]|1[0-2]))"


def require(condition, message):
    if not condition:
        raise ValueError(message)


def check_url(url):
    parts = urlsplit(url)
    require(parts.scheme == "https" and parts.hostname, f"无效的来源链接 {url}")


def validate(data):
    topics = data["topics"]
    require(set(topics) == {"生理信号基础模型", "生理参数基础模型", "生理世界基础模型", "Agent"}, "研究方向不完整")
    by_topic = {name: set() for name in topics}
    ids = set()
    references = set()
    period_ids = set()
    previous_end = ""
    for period in data["periods"]:
        pid = period["id"]
        require(pid not in period_ids and period["title"] and period["summary"], f"时期标识重复或缺少标题 {pid}")
        period_ids.add(pid)
        bounds = re.fullmatch(PERIOD_DATES, period["dates"])
        require(bounds, f"时期格式错误 {pid}")
        start, end = (month.replace(".", "-") for month in bounds.groups())
        require(previous_end < start <= end, f"时期顺序错误 {pid}")
        previous_end = end
        require(period["entries"], f"时期缺少条目 {pid}")
        previous_date = start
        for entry in period["entries"]:
            eid = entry["id"]
            require(re.fullmatch(r"[a-z0-9-]+", eid) and eid not in ids, f"条目标识错误或重复 {eid}")
            ids.add(eid)
            for key in ("title", "name", "method", "reading"):
                require(isinstance(entry[key], str) and entry[key].strip(), f"{eid} 缺少 {key}")
            month = entry["date"]
            require(re.fullmatch(r"\d{4}-(?:0[1-9]|1[0-2])", month), f"{eid} 月份无效")
            require(previous_date <= month <= end, f"{eid} 超出时期或排序错误")
            previous_date = month
            require(entry["topic"] in topics, f"{eid} 主题无效")
            by_topic[entry["topic"]].add(eid)
            require(entry["kind"] in {"论文", "数据资源", "产品案例"}, f"{eid} 条目类型无效")
            require(entry["sources"], f"{eid} 缺少来源")
            for source in entry["sources"]:
                require(source["label"], f"{eid} 来源缺少名称")
                check_url(source["url"])
            related = entry["related"]
            require(isinstance(related, list) and eid not in related, f"{eid} 对照条目无效")
            references.update(related)
    for name, info in topics.items():
        require(info["description"] and info["path"], f"{name} 缺少导读或推荐顺序")
        require(set(info["path"]) <= by_topic[name], f"{name} 推荐条目与方向不符")
    require(ids, "年谱缺少条目")
    require(references <= ids, f"对照阅读引用不存在 {references - ids}")
    return len(ids)


def check_private_terms():
    path = Path(os.environ.get("PRIVATE_TERMS", ROOT.parent / "physio-fm-private-terms.txt"))
    if not path.exists() and "PRIVATE_TERMS" not in os.environ:
        return
    terms = [line.strip().casefold() for line in path.read_text().splitlines() if line.strip()]
    for directory, folders, files in os.walk(ROOT):
        folders[:] = [name for name in folders if name not in {".git", "__pycache__"}]
        for name in files:
            file = Path(directory) / name
            try:
                content = file.read_text().casefold()
            except UnicodeDecodeError:
                continue
            require(not any(term in content for term in terms), f"{file.relative_to(ROOT)} 包含私有关键词")


if __name__ == "__main__":
    try:
        count = validate(json.loads((ROOT / "data/entries.json").read_text()))
        check_private_terms()
    except (KeyError, TypeError, ValueError, OSError) as error:
        sys.exit(f"校验失败：{error}")
    print(f"校验通过，共 {count} 项。")
