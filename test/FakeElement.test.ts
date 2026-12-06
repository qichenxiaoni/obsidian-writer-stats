import { FakeElement } from "./helpers/FakeElement";

describe("FakeElement 公共测试辅助模块", () => {
    test("支持字符串和数组类名、初始属性及独立实例", () => {
        const root = new FakeElement({
            cls: " first  second first ",
            text: "root",
            attr: { "aria-label": "根节点" }
        });
        const other = new FakeElement({
            cls: ["first", "third"]
        });

        expect(Array.from(root.classes)).toEqual(["first", "second"]);
        expect(Array.from(other.classes)).toEqual(["first", "third"]);
        expect(root.text).toBe("root");
        expect(root.attrs["aria-label"]).toBe("根节点");
        
        other.addClass("only-other");

        expect(root.classes.has("only-other")).toBe(false);
    });

    test("元素创建保留标签、子节点顺序和对象引用", () => {
        const root = new FakeElement();
        const div = root.createDiv({ cls: "card" });
        const span = div.createSpan({ text: "label" });
        const button = root.createEl("button", { text: "打开" });

        expect(root.children.map(node => node.tag)).toEqual(["div", "button"]);
        expect(root.children[0]).toBe(div);
        expect(root.children[1]).toBe(button);
        expect(div.children[0]).toBe(span);
        expect(span.tag).toBe("span");
    });

    test("类名添加、删除及 toggle 正确且保持顺序", () => {
        const root = new FakeElement({ cls: "base" });

        root.addClass("active");
        root.addClass("active");
        
        expect(Array.from(root.classes)).toEqual(["base", "active"]);
        expect(root.classList.toggle("active", false)).toBe(false);
        expect(root.classes.has("active")).toBe(false);
        expect(root.classList.toggle("active", true)).toBe(true);
        expect(root.classList.toggle("active")).toBe(false);

        root.removeClass("base");

        expect(root.classes.size).toBe(0);
    });

    test("支持按类名、文字和 aria-label 深度优先查询", () => {
        const root = new FakeElement({ cls: "item" });
        const first = root.createDiv({ cls: "item" });
        const nested = first.createSpan({ cls: "item", text: "目标" });
        const last = root.createDiv({ cls: "item", text: "目标" });

        nested.setAttribute("aria-label", "详情");

        expect(root.findAll("item")).toEqual([root, first, nested, last]);
        expect(root.findByClass("item")).toBe(root);
        expect(root.find("item")).toBe(root);
        expect(root.findByText("目标")).toBe(nested);
        expect(root.findByAria("详情")).toBe(nested);
        expect(root.findByClass("missing")).toBeUndefined();
        expect(root.findByText("missing")).toBeUndefined();
        expect(root.findByAria("missing")).toBeUndefined();
    });

    test("empty 清空文字与子节点，保留容器属性和类名", () => {
        const root = new FakeElement({ cls: "host", text: "old" });
        
        root.setAttribute("aria-busy", "true");
        root.createDiv({ cls: "child" });

        const children = root.children;

        expect(root.hasChildNodes()).toBe(true);

        root.empty();

        expect(root.children).toBe(children);
        expect(root.children).toHaveLength(0);
        expect(root.text).toBe("");
        expect(root.hasChildNodes()).toBe(false);
        expect(root.classes.has("host")).toBe(true);
        expect(root.attrs["aria-busy"]).toBe("true");
    });

    test("setText 替换已有子节点并保留新文字", () => {
        const root = new FakeElement();

        root.createDiv({ text: "old" });
        root.setText("new");

        expect(root.children).toHaveLength(0);
        expect(root.findByText("old")).toBeUndefined();
        expect(root.findByText("new")).toBe(root);
        expect(root.hasChildNodes()).toBe(true);
    });

    test("事件、进度宽度及按钮状态可以独立设置", () => {
        const root = new FakeElement();
        const button = root.createEl("button");
        const other = root.createEl("button");
        const click = jest.fn();

        button.addEventListener("click", click);
        button.listeners.click();
        button.style.width = "40%";
        button.type = "button";
        button.title = "详情";
        button.disabled = true;
        button.isConnected = false;

        expect(click).toHaveBeenCalledTimes(1);
        expect(other.listeners.click).toBeUndefined();
        expect(other.style.width).toBe("");
        expect(button.style.width).toBe("40%");
        expect(button.type).toBe("button");
        expect(button.title).toBe("详情");
        expect(button.disabled).toBe(true);
        expect(other.disabled).toBe(false);
        expect(button.isConnected).toBe(false);
        expect(other.isConnected).toBe(true);
    });
});