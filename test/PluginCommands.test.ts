import type { App, PluginManifest } from "obsidian";
import WriterStatsPlugin from "../src/main";
import { EditorEventController } from "../src/events/EditorEventController";
import { VaultEventController } from "../src/events/VaultEventController";
import { StatusBarController } from "../src/ui/StatusBarController";

jest.mock("obsidian", () => ({
    Plugin: class {
        app = {};
        addCommand = jest.fn();
        registerView = jest.fn();
        addRibbonIcon = jest.fn();
        addSettingTab = jest.fn();
    },
    Modal: class { },
    ItemView: class { },
    PluginSettingTab: class { }
}), { virtual: true });

afterEach(() => jest.restoreAllMocks());

describe("正式发布命令注册", () => {
    test("仅注册三个正式命令并保留 Dashboard 与设置入口", async () => {
        jest.spyOn(EditorEventController.prototype, "start")
            .mockImplementation(() => { });
        jest.spyOn(VaultEventController.prototype, "start")
            .mockImplementation(() => { });
        jest.spyOn(StatusBarController.prototype, "start")
            .mockImplementation(() => { });
        jest.spyOn(console, "log").mockImplementation(() => { });

        const plugin = new WriterStatsPlugin(
            {} as App,
            {} as PluginManifest
        );

        await plugin.onload();

        const commands = jest.mocked(plugin.addCommand).mock.calls
            .map(([command]) => ({
                id: command.id,
                name: command.name
            }));

        expect(commands).toEqual([
            {
                id: "open-daily-writing-statistics",
                name: "打开今日写作统计"
            },
            {
                id: "open-writer-stats-dashboard",
                name: "打开 Writer Stats Dashboard"
            },
            {
                id: "open-writer-stats-backups",
                name: "打开统计数据备份与恢复"
            }
        ]);

        expect(plugin.registerView).toHaveBeenCalledTimes(1);
        expect(plugin.addRibbonIcon).toHaveBeenCalledTimes(1);
        expect(plugin.addSettingTab).toHaveBeenCalledTimes(1);
    });
});