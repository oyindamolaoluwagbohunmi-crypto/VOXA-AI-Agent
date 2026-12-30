/* vxSet(element, "[[bell]] Text") writes text with icons in it. */
window.vxSet = (node, text) => {
    node.replaceChildren(...String(text).split(/\[\[([a-z-]+)\]\]/).map((part, i) => {
        if (i % 2 === 0) return part;
        const icon = document.createElement("vx-i");
        icon.className = `ico-${part}`;
        icon.setAttribute("aria-hidden", "true");
        return icon;
    }).filter(part => part !== ""));
    return node;
};
