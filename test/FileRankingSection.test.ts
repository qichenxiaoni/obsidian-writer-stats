import type { App } from "obsidian";
import { renderFileRankingSection } from "../src/ui/FileRankingSection";
import { FakeElement } from "./helpers/FakeElement";

jest.mock("obsidian", () => ({ TFile: class {} }), { virtual: true });

test("按删除量从大到小排序，列表和提示显示负号，原始数值不变", () => {
    const root = new FakeElement();

    const app = {
        vault: {
            getAbstractFileByPath: () => null
        }
    } as unknown as App;

    const files = [
        {
            filePath: "a.md",
            added: 10,
            deleted: 2,
            net: 8,
            activeDays: 1
        },
        {
            filePath: "b.md",
            added: 1,
            deleted: 7,
            net: -6,
            activeDays: 1
        }
    ];

    renderFileRankingSection(
        root as unknown as HTMLElement,
        app,
        {
            startDate: "2026-12-01",
            endDate: "2026-12-20",
            totalFiles: 2,
            files
        },
        "added",
        jest.fn(),
        jest.fn()
    );

    const tracks = () =>
        root.findAll("writer-stats-dashboard__ranking-track");

    expect(tracks()[0].title).toBe("排序值: +10");

    root.findByText("按删除")?.listeners.click();

    const rows = root.findAll(
        "writer-stats-dashboard__ranking-row"
    );

    expect(rows[0].findByText("b.md")).toBeDefined();

    expect(rows[0].findByText("删除 -7")).toBeDefined();

    expect(rows[1].findByText("删除 -2")).toBeDefined();

    expect(
        tracks().map(track => track.title)
    ).toEqual([
        "排序值: -7",
        "排序值: -2"
    ]);

    expect(
        files.map(file => file.deleted)
    ).toEqual([2, 7]);
});