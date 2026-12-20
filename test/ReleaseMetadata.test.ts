import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function readJson(name: string) {
    return JSON.parse(
        readFileSync(
            resolve(__dirname, "..", name),
            "utf8"
        )
    );
}

const manifest = readJson("manifest.json");
const pkg = readJson("package.json");
const lock = readJson("package-lock.json");
const versions = readJson("versions.json");

describe("发布元数据", () => {
    test("正式插件身份及桌面端支持范围正确", () => {
        expect(manifest.id).toBe("writer-stats");
        expect(manifest.name).toBe("Writer Stats");
        expect(manifest.isDesktopOnly).toBe(true);
    });

    test("发布版本与最低版本映射一致", () => {
        expect(manifest.version).toMatch(/^\d+\.\d+\.\d+$/);
        expect(pkg.version).toBe(manifest.version);
        expect(lock.version).toBe(manifest.version);
        expect(lock.packages[""].version).toBe(manifest.version);
        expect(versions[manifest.version]).toBe(manifest.minAppVersion);
    });

    test("npm 包名称、作者和许可证一致", () => {
        expect(pkg.name).toBe("obsidian-writer-stats");
        expect(lock.name).toBe(pkg.name);
        expect(lock.packages[""].name).toBe(pkg.name);
        expect(pkg.author).toBe(manifest.author);
        expect(pkg.license).toBe("0BSD");
        expect(lock.packages[""].license).toBe(pkg.license);
    });
})