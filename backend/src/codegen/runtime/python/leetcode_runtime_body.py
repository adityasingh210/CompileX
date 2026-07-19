import sys
import json
from collections import deque
from typing import List, Optional


class ListNode:
    def __init__(self, val=0, next=None):
        self.val = val
        self.next = next


class TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val = val
        self.left = left
        self.right = right


def build_list(arr):
    dummy = ListNode(0)
    cur = dummy
    for v in arr:
        cur.next = ListNode(v)
        cur = cur.next
    return dummy.next


def build_tree(arr):
    if not arr:
        return None
    nodes = [TreeNode(v) if v is not None else None for v in arr]
    n = len(nodes)
    idx = 1
    q = deque()
    if nodes[0]:
        q.append(0)
    while q and idx < n:
        cur = q.popleft()
        if idx < n:
            nodes[cur].left = nodes[idx]
            if nodes[idx]:
                q.append(idx)
            idx += 1
        if idx < n:
            nodes[cur].right = nodes[idx]
            if nodes[idx]:
                q.append(idx)
            idx += 1
    return nodes[0]


# base: "int" | "long" | "float" | "double" | "boolean" | "char" | "string" | "ListNode" | "TreeNode"
# dims: array nesting depth (0 = scalar)
def parse_val(j, base, dims):
    if dims > 0:
        return [parse_val(e, base, dims - 1) for e in j]
    if base == "ListNode":
        return build_list(j)
    if base == "TreeNode":
        return build_tree(j)
    return j  # int/long/float/double/boolean/char/string sab json.loads se already sahi type mein hain


def serialize(v, base, dims):
    if dims > 0:
        return "[" + ",".join(serialize(e, base, dims - 1) for e in v) + "]"
    if base == "ListNode":
        out = []
        while v:
            out.append(v.val)
            v = v.next
        return "[" + ",".join(str(x) for x in out) + "]"
    if base == "TreeNode":
        if v is None:
            return "[]"
        vals = []
        q = deque([v])
        while q:
            cur = q.popleft()
            if cur is None:
                vals.append("null")
                continue
            vals.append(str(cur.val))
            q.append(cur.left)
            q.append(cur.right)
        while vals and vals[-1] == "null":
            vals.pop()
        return "[" + ",".join(vals) + "]"
    return json.dumps(v)
