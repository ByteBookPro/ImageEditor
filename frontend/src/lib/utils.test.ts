import { describe, expect, it, vi } from "vitest";

import { cn, downloadBlob, toggleFromArray } from "./utils";

describe("utils", () => {
  it("combines class names", () => {
    expect(cn("a", false && "b", "c")).toBe("a c");
  });

  it("toggles values in array", () => {
    expect(toggleFromArray([1, 2, 3], 2)).toEqual([1, 3]);
    expect(toggleFromArray([1, 3], 2)).toEqual([1, 3, 2]);
  });

  it("triggers blob download", () => {
    const url = "blob:url";

    const originalCreateElement = document.createElement.bind(document);
    let anchor: HTMLAnchorElement | null = null;
    const createElement = vi
      .spyOn(document, "createElement")
      .mockImplementation((tagName: string) => {
        const element = originalCreateElement(tagName) as HTMLElement;
        if (tagName.toLowerCase() === "a") {
          anchor = element as HTMLAnchorElement;
          vi.spyOn(anchor, "click").mockImplementation(() => {});
        }
        return element;
      });

    const appendChild = vi.spyOn(document.body, "appendChild");
    const removeChild = vi.spyOn(document.body, "removeChild");

    const originalCreateObjectURL = URL.createObjectURL;
    const originalRevokeObjectURL = URL.revokeObjectURL;
    const createObjectURL = vi.fn().mockReturnValue(url);
    const revokeObjectURL = vi.fn();
    (URL as unknown as { createObjectURL: typeof createObjectURL }).createObjectURL = createObjectURL;
    (URL as unknown as { revokeObjectURL: typeof revokeObjectURL }).revokeObjectURL = revokeObjectURL;

    const blob = new Blob(["test"], { type: "text/plain" });
    downloadBlob(blob, "file.txt");

    expect(createObjectURL).toHaveBeenCalledWith(blob);
    expect(anchor).not.toBeNull();
    expect(anchor!.href).toBe(url);
    expect(anchor!.download).toBe("file.txt");
    expect(appendChild).toHaveBeenCalledWith(anchor);
    expect(anchor!.click).toHaveBeenCalled();
    expect(removeChild).toHaveBeenCalledWith(anchor);
    expect(revokeObjectURL).toHaveBeenCalledWith(url);

    // Restore overridden globals
    if (originalCreateObjectURL) {
      (URL as unknown as { createObjectURL: typeof originalCreateObjectURL }).createObjectURL =
        originalCreateObjectURL;
    } else {
      delete (URL as unknown as { createObjectURL?: typeof createObjectURL }).createObjectURL;
    }
    if (originalRevokeObjectURL) {
      (URL as unknown as { revokeObjectURL: typeof originalRevokeObjectURL }).revokeObjectURL =
        originalRevokeObjectURL;
    } else {
      delete (URL as unknown as { revokeObjectURL?: typeof revokeObjectURL }).revokeObjectURL;
    }

    createElement.mockRestore();
    appendChild.mockRestore();
    removeChild.mockRestore();
  });
});
