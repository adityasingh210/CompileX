import java.util.*;
import java.io.*;
import java.lang.reflect.Array;

// ================= 🎯 FIXED: Top-Level Package-Private Classes =================
// Ab yeh main class ke bahar hain, toh pooray file/default package mein direct accessible hain.
class ListNode {
    public int val;
    public ListNode next;
    public ListNode() {}
    public ListNode(int val) { this.val = val; }
    public ListNode(int val, ListNode next) { this.val = val; this.next = next; }
}

class TreeNode {
    public int val;
    public TreeNode left;
    public TreeNode right;
    public TreeNode() {}
    public TreeNode(int val) { this.val = val; }
    public TreeNode(int val, TreeNode left, TreeNode right) { this.val = val; this.left = left; this.right = right; }
}

// ================= Utility Runtime Class =================
public class LeetCodeRuntime {

    // ================= Minimal JSON parser -> Object tree =================
    static class JsonParser {
        String s; int i = 0;
        JsonParser(String s) { this.s = s; }
        void skipWs() { while (i < s.length() && Character.isWhitespace(s.charAt(i))) i++; }
        Object parse() {
            skipWs();
            if (i >= s.length()) return null;
            char c = s.charAt(i);
            if (c == '[') {
                i++;
                List<Object> arr = new ArrayList<>();
                skipWs();
                if (i < s.length() && s.charAt(i) == ']') { i++; return arr; }
                while (true) {
                    arr.add(parse());
                    skipWs();
                    if (i < s.length() && s.charAt(i) == ',') { i++; continue; }
                    break;
                }
                skipWs();
                if (i < s.length() && s.charAt(i) == ']') i++;
                return arr;
            } else if (c == '"') {
                i++;
                StringBuilder sb = new StringBuilder();
                while (i < s.length() && s.charAt(i) != '"') {
                    if (s.charAt(i) == '\\' && i + 1 < s.length()) { i++; sb.append(s.charAt(i)); }
                    else sb.append(s.charAt(i));
                    i++;
                }
                i++;
                return sb.toString();
            } else if (c == 't' || c == 'f') {
                boolean v = c == 't';
                i += v ? 4 : 5;
                return v;
            } else if (c == 'n') {
                i += 4;
                return null;
            } else {
                int start = i;
                while (i < s.length() && "-+.0123456789eE".indexOf(s.charAt(i)) >= 0) i++;
                return Double.parseDouble(s.substring(start, i));
            }
        }
    }

    public static Object parseJson(String s) {
        return new JsonParser(s).parse();
    }

    // ================= Generic conversion =================
    @SuppressWarnings("unchecked")
    public static Object convert(Object json, String baseType, int dims) {
        if (dims == 0) {
            switch (baseType) {
                case "int": return ((Double) json).intValue();
                case "long": return ((Double) json).longValue();
                case "float": return ((Double) json).floatValue();
                case "double": return (Double) json;
                case "boolean": return (Boolean) json;
                case "char": return ((String) json).charAt(0);
                case "string": return (String) json;
                case "ListNode": return buildList((List<Object>) json);
                case "TreeNode": return buildTree((List<Object>) json);
                default: throw new RuntimeException("Unknown type: " + baseType);
            }
        }
        List<Object> list = (List<Object>) json;
        Class<?> componentClass = classFor(baseType, dims - 1);
        Object arr = Array.newInstance(componentClass, list.size());
        for (int k = 0; k < list.size(); k++) {
            Array.set(arr, k, convert(list.get(k), baseType, dims - 1));
        }
        return arr;
    }

    static Class<?> classFor(String baseType, int dims) {
        Class<?> base;
        switch (baseType) {
            case "int": base = int.class; break;
            case "long": base = long.class; break;
            case "float": base = float.class; break;
            case "double": base = double.class; break;
            case "boolean": base = boolean.class; break;
            case "char": base = char.class; break;
            case "string": base = String.class; break;
            case "ListNode": base = ListNode.class; break;
            case "TreeNode": base = TreeNode.class; break;
            default: throw new RuntimeException("Unknown type: " + baseType);
        }
        for (int i = 0; i < dims; i++) base = Array.newInstance(base, 0).getClass();
        return base;
    }

    static ListNode buildList(List<Object> arr) {
        ListNode dummy = new ListNode(0);
        ListNode cur = dummy;
        for (Object o : arr) {
            cur.next = new ListNode(((Double) o).intValue());
            cur = cur.next;
        }
        return dummy.next;
    }

    static TreeNode buildTree(List<Object> arr) {
        if (arr.isEmpty()) return null;
        TreeNode[] nodes = new TreeNode[arr.size()];
        for (int k = 0; k < arr.size(); k++) {
            if (arr.get(k) != null) nodes[k] = new TreeNode(((Double) arr.get(k)).intValue());
        }
        int idx = 1;
        Queue<Integer> q = new LinkedList<>();
        if (nodes[0] != null) q.add(0);
        while (!q.isEmpty() && idx < nodes.length) {
            int cur = q.poll();
            if (idx < nodes.length) {
                nodes[cur].left = nodes[idx];
                if (nodes[idx] != null) q.add(idx);
                idx++;
            }
            if (idx < nodes.length) {
                nodes[cur].right = nodes[idx];
                if (nodes[idx] != null) q.add(idx);
                idx++;
            }
        }
        return nodes[0];
    }

    // ================= Serialization =================
    public static String toStr(Object v) {
        if (v == null) return "null";
        if (v instanceof int[]) return arrToStr((int[]) v);
        if (v instanceof long[]) return arrToStr((long[]) v);
        if (v instanceof double[]) return arrToStr((double[]) v);
        if (v instanceof float[]) return arrToStr((float[]) v);
        if (v instanceof boolean[]) return arrToStr((boolean[]) v);
        if (v instanceof char[]) return arrToStr((char[]) v);
        if (v instanceof Object[]) {
            StringBuilder sb = new StringBuilder("[");
            Object[] arr = (Object[]) v;
            for (int k = 0; k < arr.length; k++) {
                sb.append(toStr(arr[k]));
                if (k + 1 < arr.length) sb.append(",");
            }
            sb.append("]");
            return sb.toString();
        }
        if (v instanceof String) return "\"" + v + "\"";
        if (v instanceof Character) return "\"" + v + "\"";
        if (v instanceof ListNode) return listToStr((ListNode) v);
        if (v instanceof TreeNode) return treeToStr((TreeNode) v);
        return v.toString();
    }

    static String arrToStr(int[] a) { StringBuilder sb = new StringBuilder("["); for (int k=0;k<a.length;k++){sb.append(a[k]); if(k+1<a.length)sb.append(",");} return sb.append("]").toString(); }
    static String arrToStr(long[] a) { StringBuilder sb = new StringBuilder("["); for (int k=0;k<a.length;k++){sb.append(a[k]); if(k+1<a.length)sb.append(",");} return sb.append("]").toString(); }
    static String arrToStr(double[] a) { StringBuilder sb = new StringBuilder("["); for (int k=0;k<a.length;k++){sb.append(a[k]); if(k+1<a.length)sb.append(",");} return sb.append("]").toString(); }
    static String arrToStr(float[] a) { StringBuilder sb = new StringBuilder("["); for (int k=0;k<a.length;k++){sb.append(a[k]); if(k+1<a.length)sb.append(",");} return sb.append("]").toString(); }
    static String arrToStr(boolean[] a) { StringBuilder sb = new StringBuilder("["); for (int k=0;k<a.length;k++){sb.append(a[k]); if(k+1<a.length)sb.append(",");} return sb.append("]").toString(); }
    static String arrToStr(char[] a) { StringBuilder sb = new StringBuilder("["); for (int k=0;k<a.length;k++){sb.append("\"").append(a[k]).append("\""); if(k+1<a.length)sb.append(",");} return sb.append("]").toString(); }

    static String listToStr(ListNode head) {
        StringBuilder sb = new StringBuilder("[");
        while (head != null) {
            sb.append(head.val);
            if (head.next != null) sb.append(",");
            head = head.next;
        }
        return sb.append("]").toString();
    }

    static String treeToStr(TreeNode root) {
        if (root == null) return "[]";
        List<String> vals = new ArrayList<>();
        Queue<TreeNode> q = new LinkedList<>();
        q.add(root);
        while (!q.isEmpty()) {
            TreeNode cur = q.poll();
            if (cur == null) { vals.add("null"); continue; }
            vals.add(String.valueOf(cur.val));
            q.add(cur.left);
            q.add(cur.right);
        }
        while (!vals.isEmpty() && vals.get(vals.size()-1).equals("null")) vals.remove(vals.size()-1);
        return "[" + String.join(",", vals) + "]";
    }
}