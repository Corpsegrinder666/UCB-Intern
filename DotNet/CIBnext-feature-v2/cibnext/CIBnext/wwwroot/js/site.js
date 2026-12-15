document.addEventListener("DOMContentLoaded", function () {

    // Pages swapped in by the navigation below fire this event again:
    // then only the page part is started again, never the menu or the layout.
    if (window.cibInitPage) {
        window.cibInitPage();
        return;
    }

    const messageSelector =
        "#validationModal, #messageModal, #clientMessageModal, " +
        ".message-overlay:not(#deleteConfirmModal)";

    const titles = {
        error: "Error",
        warning: "Please Check",
        success: "Success",
        info: "Information"
    };

    /*
     * Message popups: one consistent look on every page.
     *
     * - Title: generic or oddly worded titles become "Please Check" / "Error"
     *   / "Success" / "Information"; other titles are put in Title Case.
     * - Text: <br/> tags, new lines and leading "- " bullets are cleaned up.
     *   One line becomes a paragraph, several lines become a bullet list.
     * - Type: popups that carry no type (success / warning / error / info)
     *   get one from their wording, so header, bullets and OK button match.
     */

    const messageTypes = ["error", "warning", "success", "info"];

    const defaultTitles = {
        error: "Error",
        warning: "Please Check",
        success: "Success",
        info: "Information"
    };

    const genericTitles = [
        "message",
        "validation",
        "validation message",
        "validation required",
        "please check",
        "please check your information"
    ];

    const smallWords = [
        "a", "an", "and", "as", "at", "by", "for", "in", "of", "on", "or",
        "the", "to"
    ];

    function toTitleCase(text) {
        return text
            .toLowerCase()
            .split(/\s+/)
            .map(function (word, index) {
                if (index > 0 && smallWords.indexOf(word) !== -1) {
                    return word;
                }

                return word.charAt(0).toUpperCase() + word.slice(1);
            })
            .join(" ");
    }

    function readMessageLines(element) {
        const html = element.innerHTML.replace(/<br\s*\/?>/gi, "\n");

        // DOMParser keeps the text only and never runs scripts or loads images.
        const text = new DOMParser()
            .parseFromString(html, "text/html")
            .body.textContent
            .replace(/&lt;br\s*\/?&gt;|<br\s*\/?>/gi, "\n");

        return text
            .split(/\r?\n/)
            .map(function (line) {
                return line
                    .replace(/^\s*[-\u2022*]\s+/, "")
                    .replace(/\s+/g, " ")
                    .trim();
            })
            .filter(function (line) {
                return line.length > 0;
            });
    }

    function tidyLine(line) {
        let result = line.charAt(0).toUpperCase() + line.slice(1);

        // A closing full stop for sentences; codes and "label: value" stay as typed.
        if (/[A-Za-z]$/.test(result) && result.indexOf(":") === -1) {
            result += ".";
        }

        return result;
    }

    function guessMessageType(text) {
        if (/successfully|saved\.?$/i.test(text)) {
            return "success";
        }

        if (/failed|could not|unexpected error|unable to/i.test(text)) {
            return "error";
        }

        return "warning";
    }

    function formatMessagePopup(modal) {
        const header = modal.querySelector(".message-header");
        const body = modal.querySelector(".message-body");

        if (!header || !body || body.dataset.formatted === "true") {
            return;
        }

        const lines = readMessageLines(body).map(tidyLine);
        const plainText = lines.join(" ");

        let type = messageTypes.find(function (name) {
            return header.classList.contains(name) ||
                body.classList.contains(name);
        });

        if (!type) {
            type = guessMessageType(plainText);
        }

        // header, body and the OK button always share the type
        [header, body].concat(
            Array.prototype.slice.call(
                modal.querySelectorAll(".message-footer .message-button, .message-footer .message-ok")
            )
        ).forEach(function (element) {
            messageTypes.forEach(function (name) {
                element.classList.toggle(name, name === type);
            });
        });

        // title
        const heading = header.querySelector("h3, h5");

        if (heading) {
            const original = heading.textContent.trim();
            let title;

            if (!original || genericTitles.indexOf(original.toLowerCase()) !== -1) {
                title = defaultTitles[type];

                if (type === "error" && /sav(e|ing)/i.test(plainText)) {
                    title = "Save Failed";
                }
            } else {
                title = toTitleCase(original);
            }

            heading.textContent = title;
        }

        // text
        body.textContent = "";

        let items = lines;

        if (lines.length > 1 && /:$/.test(lines[0])) {
            const intro = document.createElement("p");
            intro.className = "message-intro";
            intro.textContent = lines[0];
            body.appendChild(intro);
            items = lines.slice(1);
        }

        if (items.length === 1 && body.children.length === 0) {
            const paragraph = document.createElement("p");
            paragraph.className = "message-text";
            paragraph.textContent = items[0];
            body.appendChild(paragraph);
        } else if (items.length > 0) {
            const list = document.createElement("ul");
            list.className = "message-list";

            items.forEach(function (item) {
                const entry = document.createElement("li");
                entry.textContent = item;
                list.appendChild(entry);
            });

            body.appendChild(list);
        }

        body.dataset.formatted = "true";
    }

    /*
     * Sidebar and menu functionality
     *
     * Wide screens: the hamburger button switches the menu between full
     * width and icons only (the choice is remembered).
     * Small windows: the menu is the icon strip; the hamburger opens it over the page.
     */

    const sidebar = document.getElementById("sidebar");
    const sidebarToggle = document.getElementById("sidebarToggle");
    const sidebarBackdrop = document.getElementById("sidebarBackdrop");
    const smallScreen = window.matchMedia("(max-width: 900px)");

    function isSmallScreen() {
        return smallScreen.matches;
    }

    // true while the menu shows icons only (collapsed, or a small window with the menu closed)
    function isRailMenu() {
        return !!sidebar && (isSmallScreen()
            ? !sidebar.classList.contains("open")
            : sidebar.classList.contains("collapsed"));
    }

    function updateMenuButton() {
        if (!sidebar || !sidebarToggle) {
            return;
        }

        sidebarToggle.setAttribute(
            "aria-expanded",
            String(isSmallScreen()
                ? sidebar.classList.contains("open")
                : !sidebar.classList.contains("collapsed"))
        );
    }

    function closeMenuDrawer() {
        if (!sidebar) {
            return;
        }

        sidebar.classList.remove("open");
        document.body.classList.remove("menu-open");
        updateMenuButton();
    }

    function setMenuCollapsed(collapsed) {
        sidebar.classList.toggle("collapsed", collapsed);

        try {
            localStorage.setItem("cibSidebarCollapsed", String(collapsed));
        } catch (error) {
            // the choice is simply not remembered
        }

        updateMenuButton();
    }

    if (sidebar) {
        let wasCollapsed = false;

        try {
            wasCollapsed = localStorage.getItem("cibSidebarCollapsed") === "true";
        } catch (error) {
            // storage is blocked: start expanded
        }

        if (wasCollapsed) {
            sidebar.classList.add("collapsed");
        }

        updateMenuButton();
    }

    if (sidebar && sidebarToggle) {
        sidebarToggle.addEventListener("click", function () {
            if (isSmallScreen()) {
                const open = !sidebar.classList.contains("open");

                sidebar.classList.toggle("open", open);
                document.body.classList.toggle("menu-open", open);
                updateMenuButton();
            } else {
                setMenuCollapsed(!sidebar.classList.contains("collapsed"));
            }
        });

        if (sidebarBackdrop) {
            sidebarBackdrop.addEventListener("click", closeMenuDrawer);
        }

        // choosing a page closes the sliding menu
        sidebar.addEventListener("click", function (event) {
            const link = event.target.closest ? event.target.closest("a[href]") : null;

            if (link && isSmallScreen()) {
                closeMenuDrawer();
            }
        });

        document.addEventListener("keydown", function (event) {
            if (event.key === "Escape" && sidebar.classList.contains("open")) {
                closeMenuDrawer();
                sidebarToggle.focus();
            }
        });

        const onScreenSizeChange = function () {
            closeMenuDrawer();
            updateMenuButton();
        };

        if (smallScreen.addEventListener) {
            smallScreen.addEventListener("change", onScreenSizeChange);
        } else if (smallScreen.addListener) {
            smallScreen.addListener(onScreenSizeChange);
        }
    }

    /*
     * Menu: highlight the page you are on and open its group.
     * The menu also remembers which groups were open and how far it was
     * scrolled, so even a full browser refresh looks the same as before.
     */

    const GROUPS_KEY = "cibMenuGroups";
    const SCROLL_KEY = "cibMenuScroll";
    const menuScroller = sidebar ? sidebar.querySelector(".sidebar-inner") : null;

    function readGroupStates() {
        try {
            return JSON.parse(sessionStorage.getItem(GROUPS_KEY)) || {};
        } catch (error) {
            return {};
        }
    }

    function saveGroupState(id, open) {
        try {
            const states = readGroupStates();
            states[id] = open;
            sessionStorage.setItem(GROUPS_KEY, JSON.stringify(states));
        } catch (error) {
            // the menu simply forgets the state
        }
    }

    function highlightMenu() {
        if (!sidebar) {
            return;
        }

        sidebar.querySelectorAll(".tree a.active").forEach(function (link) {
            link.classList.remove("active");
            link.removeAttribute("aria-current");
        });

        sidebar.querySelectorAll(".toggle.has-active").forEach(function (toggle) {
            toggle.classList.remove("has-active");
        });

        const lastPart = function (path) {
            const parts = path.toLowerCase().replace(/\/+$/, "").split("/");
            return { folder: parts.slice(0, -1).join("/"), name: parts[parts.length - 1] || "" };
        };

        const links = Array.prototype.slice
            .call(sidebar.querySelectorAll(".tree a[href]"))
            .filter(function (link) {
                const href = link.getAttribute("href");
                return href && href.charAt(0) === "/";
            });

        const here = lastPart(window.location.pathname);
        let match = null;

        links.forEach(function (link) {
            if (!match && lastPart(link.pathname).folder + "/" + lastPart(link.pathname).name ===
                here.folder + "/" + here.name) {
                match = link;
            }
        });

        if (!match) {
            // Add... and ...ErrorList pages belong to their menu entry
            const base = here.name.replace(/^add/, "").replace(/errorlist$/, "");

            links.forEach(function (link) {
                const target = lastPart(link.pathname);

                if (!match && base && target.folder === here.folder &&
                    (target.name === base || target.name.indexOf(base) === 0)) {
                    match = link;
                }
            });
        }

        if (!match) {
            return;
        }

        match.classList.add("active");
        match.setAttribute("aria-current", "page");

        let group = match.closest("ul.submenu");

        while (group) {
            group.classList.remove("closed");

            const header = sidebar.querySelector('[data-menu-toggle="' + group.id + '"]');

            if (header) {
                header.classList.add("open", "has-active");
                header.setAttribute("aria-expanded", "true");
            }

            group = group.parentElement ? group.parentElement.closest("ul.submenu") : null;
        }

        if (menuScroller) {
            const linkBox = match.getBoundingClientRect();
            const innerBox = menuScroller.getBoundingClientRect();

            if (linkBox.bottom > innerBox.bottom - 8) {
                menuScroller.scrollTop += linkBox.bottom - innerBox.bottom + 40;
            } else if (linkBox.top < innerBox.top + 8) {
                menuScroller.scrollTop -= innerBox.top - linkBox.top + 40;
            }
        }
    }

    if (sidebar) {
        // groups that were closed earlier stay closed
        const savedGroups = readGroupStates();

        sidebar.querySelectorAll("[data-menu-toggle]").forEach(function (button) {
            const menu = document.getElementById(button.getAttribute("data-menu-toggle"));

            if (menu && savedGroups[menu.id] === false) {
                menu.classList.add("closed");
                button.classList.remove("open");
                button.setAttribute("aria-expanded", "false");
            }
        });

        if (menuScroller) {
            try {
                menuScroller.scrollTop = Number(sessionStorage.getItem(SCROLL_KEY)) || 0;
            } catch (error) {
                // start at the top
            }

            menuScroller.addEventListener("scroll", function () {
                try {
                    sessionStorage.setItem(SCROLL_KEY, String(menuScroller.scrollTop));
                } catch (error) {
                    // nothing to remember
                }
            }, { passive: true });
        }

        highlightMenu();
    }

    // names next to the icons while the menu shows icons only
    if (sidebar) {
        const tip = document.createElement("div");
        tip.className = "nav-tip";
        document.body.appendChild(tip);

        const hideTip = function () {
            tip.classList.remove("show");
        };

        sidebar.addEventListener("mouseover", function (event) {
            const item = event.target.closest ? event.target.closest(".tree a, .toggle") : null;

            if (!item || !isRailMenu()) {
                hideTip();
                return;
            }

            const label = item.querySelector(".label");

            if (!label) {
                hideTip();
                return;
            }

            const box = item.getBoundingClientRect();

            tip.textContent = label.textContent.trim();
            tip.style.left = (box.right + 10) + "px";
            tip.style.top = (box.top + box.height / 2 - tip.offsetHeight / 2) + "px";
            tip.classList.add("show");
        });

        // Up / Down / Home / End move through the menu entries
        sidebar.addEventListener("keydown", function (event) {
            const keys = ["ArrowDown", "ArrowUp", "Home", "End"];

            if (keys.indexOf(event.key) === -1 || event.altKey || event.ctrlKey || event.metaKey) {
                return;
            }

            const entries = Array.prototype.filter.call(
                sidebar.querySelectorAll(".tree a[href], .tree .toggle"),
                function (entry) {
                    return entry.offsetParent !== null;
                }
            );

            const at = entries.indexOf(document.activeElement);

            if (!entries.length || at === -1) {
                return;
            }

            event.preventDefault();

            let target = at;

            if (event.key === "ArrowDown") {
                target = Math.min(entries.length - 1, at + 1);
            } else if (event.key === "ArrowUp") {
                target = Math.max(0, at - 1);
            } else if (event.key === "Home") {
                target = 0;
            } else {
                target = entries.length - 1;
            }

            entries[target].focus();
        });

        sidebar.addEventListener("mouseleave", hideTip);
        sidebar.addEventListener("click", hideTip);
        window.addEventListener("resize", hideTip);

        if (menuScroller) {
            menuScroller.addEventListener("scroll", hideTip);
        }
    }

    /*
     * Responsive layout
     * 1) The content area gets cw-NNN classes (cw-900 = narrower than 900px, ...).
     *    The CSS uses them, so every page adapts to the width it really has,
     *    whether the menu is open or collapsed.
     * 2) The menu is never opened or closed automatically while the window is
     *    resized. On a small screen it is hidden until the hamburger is used.
     */

    const contentArea = document.querySelector(".wrapper > .content");

    if (contentArea) {
        const contentSteps = [1000, 900, 780, 640, 560, 420];

        const markContentWidth = function () {
            const style = window.getComputedStyle(contentArea);
            const width = contentArea.clientWidth
                - parseFloat(style.paddingLeft)
                - parseFloat(style.paddingRight);

            contentSteps.forEach(function (step) {
                contentArea.classList.toggle("cw-" + step, width < step);
            });
        };

        markContentWidth();

        if (window.ResizeObserver) {
            new ResizeObserver(markContentWidth).observe(contentArea);
        } else {
            window.addEventListener("resize", markContentWidth);
        }
    }

    document.querySelectorAll("[data-menu-toggle]").forEach(function (button) {
        const toggleGroup = function () {
            const menuId = button.getAttribute("data-menu-toggle");
            const menu = document.getElementById(menuId);

            if (!menu) {
                return;
            }

            // in the icon-only menu a group icon opens the full menu first
            if (isRailMenu()) {
                if (isSmallScreen()) {
                    sidebar.classList.add("open");
                    document.body.classList.add("menu-open");
                    updateMenuButton();
                } else {
                    setMenuCollapsed(false);
                }

                menu.classList.remove("closed");
                button.classList.add("open");
                button.setAttribute("aria-expanded", "true");
                saveGroupState(menuId, true);
                return;
            }

            const closed = menu.classList.toggle("closed");

            button.classList.toggle("open", !closed);
            button.setAttribute("aria-expanded", String(!closed));
            saveGroupState(menuId, !closed);
        };

        button.addEventListener("click", toggleGroup);

        button.addEventListener("keydown", function (event) {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                toggleGroup();
            }
        });
    });

    /*
     * Close an ordinary message popup.
     * The delete-confirmation dialog is deliberately excluded.
     */

    function closeMessage(modal) {
        if (!modal || modal.id === "deleteConfirmModal") {
            return;
        }

        if (modal.id === "validationModal") {
            modal.classList.remove("show");
        } else {
            modal.classList.add("hidden");
        }

        modal.style.display = "none";
        modal.setAttribute("aria-hidden", "true");
    }

    function isVisible(modal) {
        return !!modal &&
            modal.isConnected &&
            modal.getAttribute("aria-hidden") !== "true" &&
            !modal.classList.contains("hidden") &&
            window.getComputedStyle(modal).display !== "none";
    }

    /*
     * Initialize server-rendered message popups.
     * Do not initialize delete-confirmation dialogs here.
     */

    function initializeMessage(modal) {
        if (
            !modal ||
            modal.id === "deleteConfirmModal" ||
            modal.dataset.popupInitialized === "true"
        ) {
            return;
        }

        modal.dataset.popupInitialized = "true";

        formatMessagePopup(modal);

        modal.querySelectorAll(
            "[data-validation-close], " +
            ".message-close, .message-ok, .message-button, " +
            ".validation-modal-close, .validation-modal-footer button"
        ).forEach(function (button) {
            button.addEventListener("click", function (event) {
                event.preventDefault();
                closeMessage(modal);
            });
        });

        // Backdrop clicks close the message, not clicks inside its dialog.
        modal.addEventListener("click", function (event) {
            if (event.target === modal) {
                closeMessage(modal);
            }
        });

        if (
            modal.id === "validationModal" &&
            modal.dataset.show === "true"
        ) {
            modal.classList.add("show");
            modal.style.display = "flex";
            modal.setAttribute("aria-hidden", "false");
        } else if (modal.style.display !== "none") {
            modal.setAttribute("aria-hidden", "false");
        }

        // Success messages are temporary; other messages remain until closed.
        const isSuccess = modal.querySelector(
            ".message-header.success, .message-body.success, " +
            ".message-button.success, .message-ok.success"
        );

        if (isSuccess && isVisible(modal)) {
            window.setTimeout(function () {
                closeMessage(modal);
            }, 3000);
        }
    }

    function reloadPage() {
        if (window.cibReload) {
            window.cibReload();
        } else {
            window.location.reload();
        }
    }

    /*
     * Shared popup API.
     * Pages can call window.showSharedMessage(type, message).
     */

    window.showSharedMessage = function (type, message) {
        const popupType = Object.prototype.hasOwnProperty.call(titles, type)
            ? type
            : "error";

        // Remove an earlier dynamically generated message, if present.
        document.querySelectorAll(".shared-dynamic-message").forEach(
            function (popup) {
                popup.remove();
            }
        );

        const overlay = document.createElement("div");
        overlay.className =
            "message-overlay shared-dynamic-message";
        overlay.setAttribute("role", "dialog");
        overlay.setAttribute("aria-modal", "true");
        overlay.setAttribute("aria-label", titles[popupType]);

        const dialog = document.createElement("div");
        dialog.className = "message-dialog";

        const header = document.createElement("div");
        header.className = "message-header " + popupType;

        const heading = document.createElement("h3");
        heading.textContent = titles[popupType];

        const closeButton = document.createElement("button");
        closeButton.type = "button";
        closeButton.className = "message-close";
        closeButton.setAttribute("aria-label", "Close message");
        closeButton.textContent = "\u00D7";

        const body = document.createElement("div");
        body.className = "message-body " + popupType;
        body.textContent = message == null ? "" : String(message);

        const footer = document.createElement("div");
        footer.className = "message-footer";

        const okButton = document.createElement("button");
        okButton.type = "button";
        okButton.className = "message-button " + popupType;
        okButton.textContent = "OK";

        function closePopup() {
            overlay.remove();
        }

        closeButton.addEventListener("click", closePopup);
        okButton.addEventListener("click", closePopup);

        overlay.addEventListener("click", function (event) {
            if (event.target === overlay) {
                closePopup();
            }
        });

        header.appendChild(heading);
        header.appendChild(closeButton);
        footer.appendChild(okButton);

        dialog.appendChild(header);
        dialog.appendChild(body);
        dialog.appendChild(footer);
        overlay.appendChild(dialog);

        formatMessagePopup(overlay);

        document.body.appendChild(overlay);

        if (popupType === "success") {
            window.setTimeout(function () {
                if (overlay.isConnected) {
                    overlay.remove();
                }
            }, 3000);
        }

        return overlay;
    };

    /*
     * Date fields (all pages)
     *
     * An unset date arrives from the server as 0001-01-01 (the minimum date),
     * which shows as "01/01/0001". Show it as an empty mm/dd/yyyy field instead,
     * exactly like the fields that are already empty (for example Date of Law Suit).
     *
     * The fields that were cleared are remembered. If the user leaves one empty,
     * the original 0001-01-01 is put back just before the form is sent, so what
     * the server receives is exactly what it received before.
     */

    function clearUnsetDates(root) {
        (root || document).querySelectorAll('input[type="date"]').forEach(
            function (input) {
                if (input.value === "0001-01-01") {
                    input.value = "";
                    input.dataset.unsetDate = "true";
                }
            }
        );
    }

    // Back/forward navigation can restore the page from the browser cache.
    window.addEventListener("pageshow", function (event) {
        if (event.persisted) {
            clearUnsetDates(document);
        }
    });

    document.addEventListener("submit", function (event) {
        const form = event.target;

        if (
            event.defaultPrevented ||
            !form ||
            form.tagName !== "FORM"
        ) {
            return;
        }

        form.querySelectorAll(
            'input[type="date"][data-unset-date="true"]'
        ).forEach(function (input) {
            if (input.value === "") {
                input.value = "0001-01-01";
            }
        });
    });

    /*
     * Escape closes ordinary messages only.
     * Delete confirmation stays separate and requires its own controls.
     */

    document.addEventListener("keydown", function (event) {
        if (event.key !== "Escape") {
            return;
        }

        document.querySelectorAll(messageSelector).forEach(function (modal) {
            if (isVisible(modal)) {
                closeMessage(modal);
            }
        });

        document.querySelectorAll(".shared-dynamic-message").forEach(
            function (modal) {
                modal.remove();
            }
        );
    });

    function initPage() {
        document.querySelectorAll(messageSelector).forEach(initializeMessage);

        /*
         * Display server-side messages using the shared popup.
         * Used by pages containing elements with data-shared-message.
         */

        document.querySelectorAll("[data-shared-message]").forEach(function (element) {
            const message = element.getAttribute("data-shared-message");
            const type = element.getAttribute("data-message-type") || "error";

            if (
                message &&
                typeof window.showSharedMessage === "function"
            ) {
                window.showSharedMessage(type, message);
            }

            element.remove();
        });

        /*
         * Personal Information page functionality
         */

        const personalDeleteOpen = document.querySelector(
            "[data-personal-delete-open]"
        );

        if (personalDeleteOpen) {
            personalDeleteOpen.addEventListener("click", function () {
                const checkboxes = document.querySelectorAll(
                    '#deleteForm input[name="SelectedCodes"]:checked'
                );

                if (checkboxes.length === 0) {
                    window.showSharedMessage(
                        "warning",
                        "Please select at least one record to delete."
                    );
                    return;
                }

                const modal = document.getElementById("deleteConfirmModal");

                if (modal) {
                    modal.classList.remove("hidden");
                    modal.style.display = "flex";
                    modal.setAttribute("aria-hidden", "false");
                }
            });
        }

        const personalDeleteConfirm = document.querySelector(
            "[data-personal-delete-confirm]"
        );

        if (personalDeleteConfirm) {
            personalDeleteConfirm.addEventListener("click", function () {
                const form = document.getElementById("deleteForm");
                const modal = document.getElementById("deleteConfirmModal");

                if (form) {
                    if (modal) {
                        modal.classList.add("hidden");
                        modal.style.display = "none";
                        modal.setAttribute("aria-hidden", "true");
                    }

                    form.requestSubmit();
                }
            });
        }

        const personalRefresh = document.querySelector("[data-personal-refresh]");

        if (personalRefresh) {
            personalRefresh.addEventListener("click", function () {
                const searchForm = document.querySelector('form[method="get"]');

                if (!searchForm) {
                    return;
                }

                const currentUrl = new URL(window.location.href);
                const currentPageIndex = currentUrl.searchParams.get("PageIndex") || "1";

                let pageIndexInput = searchForm.querySelector(
                    'input[name="PageIndex"]'
                );

                if (!pageIndexInput) {
                    pageIndexInput = document.createElement("input");
                    pageIndexInput.type = "hidden";
                    pageIndexInput.name = "PageIndex";
                    searchForm.appendChild(pageIndexInput);
                }

                pageIndexInput.value = currentPageIndex;

                searchForm.requestSubmit();
            });
        }

        /*
         * Institution Information page functionality
         */

        const institutionDeleteOpen = document.querySelector(
            "[data-institution-delete-open]"
        );

        if (institutionDeleteOpen) {
            institutionDeleteOpen.addEventListener("click", function () {
                const selected = document.querySelectorAll(
                    '#deleteForm input[name="SelectedCodes"]:checked'
                );

                if (selected.length === 0) {
                    window.showSharedMessage(
                        "warning",
                        "Please select at least one record to delete."
                    );
                    return;
                }

                const modal = document.getElementById("deleteConfirmModal");

                if (modal) {
                    modal.classList.remove("hidden");
                    modal.style.display = "flex";
                    modal.setAttribute("aria-hidden", "false");
                }
            });
        }

        const institutionDeleteConfirm = document.querySelector(
            "[data-institution-delete-confirm]"
        );

        if (institutionDeleteConfirm) {
            institutionDeleteConfirm.addEventListener("click", function () {
                const form = document.getElementById("deleteForm");
                const modal = document.getElementById("deleteConfirmModal");

                if (form) {
                    if (modal) {
                        modal.classList.add("hidden");
                        modal.style.display = "none";
                        modal.setAttribute("aria-hidden", "true");
                    }

                    form.requestSubmit();
                }
            });
        }

        const institutionRefresh = document.querySelector(
            "[data-institution-refresh]"
        );

        if (institutionRefresh) {
            institutionRefresh.addEventListener("click", function () {
                reloadPage();
            });
        }

        /*
         * Owner Links page functionality
         */

        const ownerDeleteOpen = document.querySelector(
            "[data-owner-delete-open]"
        );

        if (ownerDeleteOpen) {
            ownerDeleteOpen.addEventListener("click", function () {
                const checkboxes = document.querySelectorAll(
                    '#deleteForm input[name="SelectedLinks"]:checked'
                );

                if (checkboxes.length === 0) {
                    window.showSharedMessage(
                        "warning",
                        "Please select at least one owner link record before deleting."
                    );
                    return;
                }

                const modal = document.getElementById("deleteConfirmModal");

                if (modal) {
                    modal.classList.remove("hidden");
                    modal.style.display = "flex";
                    modal.setAttribute("aria-hidden", "false");
                }
            });
        }

        const ownerDeleteConfirm = document.querySelector(
            "[data-owner-delete-confirm]"
        );

        if (ownerDeleteConfirm) {
            ownerDeleteConfirm.addEventListener("click", function () {
                const form = document.getElementById("deleteForm");
                const modal = document.getElementById("deleteConfirmModal");

                if (form) {
                    if (modal) {
                        modal.classList.add("hidden");
                        modal.style.display = "none";
                        modal.setAttribute("aria-hidden", "true");
                    }

                    form.requestSubmit();
                }
            });
        }

        const ownerRefresh = document.querySelector(
            "[data-owner-refresh]"
        );

        if (ownerRefresh) {
            ownerRefresh.addEventListener("click", function () {
                reloadPage();
            });
        }

        /*
         * Installment Contract page functionality
         */

        const installmentDeleteOpen = document.querySelector(
            "[data-installment-delete-open]"
        );

        if (installmentDeleteOpen) {
            installmentDeleteOpen.addEventListener("click", function () {
                const form = document.getElementById("deleteContractsForm");

                if (!form) {
                    return;
                }

                const selected = form.querySelectorAll(
                    'input[name="SelectedCodes"]:checked'
                );

                if (selected.length === 0) {
                    window.showSharedMessage(
                        "warning",
                        "Please select at least one record to delete."
                    );
                    return;
                }

                const modal = document.getElementById("deleteConfirmModal");

                if (modal) {
                    modal.classList.remove("hidden");
                    modal.style.display = "flex";
                    modal.setAttribute("aria-hidden", "false");
                }
            });
        }

        const installmentDeleteConfirm = document.querySelector(
            "[data-installment-delete-confirm]"
        );

        if (installmentDeleteConfirm) {
            installmentDeleteConfirm.addEventListener("click", function () {
                const form = document.getElementById("deleteContractsForm");
                const modal = document.getElementById("deleteConfirmModal");

                if (form) {
                    if (modal) {
                        modal.classList.add("hidden");
                        modal.style.display = "none";
                        modal.setAttribute("aria-hidden", "true");
                    }

                    form.requestSubmit();
                }
            });
        }

        const installmentRefresh = document.querySelector(
            "[data-installment-refresh]"
        );

        if (installmentRefresh) {
            installmentRefresh.addEventListener("click", function () {
                reloadPage();
            });
        }

        /*
         * Non-Installment Contract page functionality
         */

        const nonInstallmentDeleteForm = document.getElementById("deleteContractsForm");
        const nonInstallmentDeleteModal = document.getElementById("deleteConfirmModal");
        const nonInstallmentConfirmButton = document.getElementById("confirmDeleteButton");
        const nonInstallmentCancelButton = document.getElementById("cancelDeleteButton");

        if (
            nonInstallmentDeleteForm &&
            nonInstallmentDeleteModal &&
            nonInstallmentConfirmButton &&
            nonInstallmentCancelButton
        ) {
            let deleteConfirmed = false;

            function openNonInstallmentDeleteConfirmation() {
                nonInstallmentDeleteModal.style.display = "flex";
                nonInstallmentDeleteModal.style.removeProperty("display");
                nonInstallmentDeleteModal.classList.add("show");
                nonInstallmentConfirmButton.focus();
            }

            function closeNonInstallmentDeleteConfirmation() {
                nonInstallmentDeleteModal.classList.remove("show");
                nonInstallmentDeleteModal.style.display = "none";
            }

            nonInstallmentDeleteForm.addEventListener("submit", function (event) {
                if (deleteConfirmed) {
                    return;
                }

                event.preventDefault();

                const selected = nonInstallmentDeleteForm.querySelectorAll(
                    'input[name="SelectedCodes"]:checked'
                );

                if (selected.length === 0) {
                    window.showSharedMessage(
                        "warning",
                        "Please select at least one record to delete."
                    );

                    return;
                }

                openNonInstallmentDeleteConfirmation();
            });

            nonInstallmentConfirmButton.addEventListener("click", function () {
                deleteConfirmed = true;
                closeNonInstallmentDeleteConfirmation();
                nonInstallmentDeleteForm.requestSubmit();
            });

            nonInstallmentCancelButton.addEventListener("click", function () {
                closeNonInstallmentDeleteConfirmation();
            });

            nonInstallmentDeleteModal.addEventListener("click", function (event) {
                if (event.target === nonInstallmentDeleteModal) {
                    closeNonInstallmentDeleteConfirmation();
                }
            });
        }

        document.querySelectorAll("[data-noninstallment-refresh]").forEach(function (button) {
            button.addEventListener("click", function () {
                reloadPage();
            });
        });

        /*
         * Contract Links page functionality
         */

        const contractCodeInput = document.getElementById("fiContractCode");
        const primaryCodeInput = document.getElementById("fiPrimaryCode");

        if (contractCodeInput && primaryCodeInput) {
            let lastLookupCode = "";
            let lookupRequest = 0;
            let lookupTimer = null;

            async function lookupPrimaryCode() {
                const contractCode = contractCodeInput.value.trim();

                if (!contractCode) {
                    lookupRequest++;
                    lastLookupCode = "";
                    primaryCodeInput.value = "";
                    primaryCodeInput.setCustomValidity("");
                    return;
                }

                if (
                    contractCode === lastLookupCode &&
                    primaryCodeInput.value.trim() !== ""
                ) {
                    return;
                }

                lastLookupCode = contractCode;

                const currentRequest = ++lookupRequest;

                primaryCodeInput.value = "";
                primaryCodeInput.setCustomValidity("");

                try {
                    const lookupUrl = new URL(
                        contractCodeInput.dataset.primaryCodeLookupUrl,
                        window.location.origin
                    );

                    lookupUrl.searchParams.set("contractCode", contractCode);

                    const response = await fetch(lookupUrl);

                    if (!response.ok) {
                        throw new Error("The contract lookup request failed.");
                    }

                    const result = await response.json();

                    // Ignore an outdated response if the user has typed a new code.
                    if (currentRequest !== lookupRequest) {
                        return;
                    }

                    if (result.success) {
                        primaryCodeInput.value = result.primaryCode;
                        primaryCodeInput.setCustomValidity("");
                    } else {
                        lastLookupCode = "";

                        primaryCodeInput.value = "";
                        primaryCodeInput.setCustomValidity(
                            result.message || "No matching contract was found."
                        );

                        primaryCodeInput.reportValidity();
                    }
                } catch (error) {
                    if (currentRequest !== lookupRequest) {
                        return;
                    }

                    lastLookupCode = "";

                    primaryCodeInput.value = "";
                    primaryCodeInput.setCustomValidity(
                        "Unable to retrieve the primary code. Please try again."
                    );

                    primaryCodeInput.reportValidity();

                    console.error("Primary code lookup error:", error);
                }
            }

            /*
             * Automatically look up the primary code while typing.
             * The short delay prevents unnecessary requests for every keystroke.
             */

            contractCodeInput.addEventListener("input", function () {
                clearTimeout(lookupTimer);

                const contractCode = contractCodeInput.value.trim();

                // Invalidate any previous lookup response.
                lookupRequest++;
                lastLookupCode = "";

                // Clear the previous primary code immediately.
                primaryCodeInput.value = "";
                primaryCodeInput.setCustomValidity("");

                if (!contractCode) {
                    return;
                }

                lookupTimer = setTimeout(function () {
                    lookupPrimaryCode();
                }, 300);
            });

            /*
             * If the user leaves the field before the delay finishes,
             * perform the lookup immediately.
             */

            contractCodeInput.addEventListener("blur", function () {
                clearTimeout(lookupTimer);
                lookupPrimaryCode();
            });
        }

        const contractLinksDeleteForm = document.getElementById("deleteLinksForm");
        const contractLinksDeleteModal = document.getElementById("deleteConfirmModal");

        const contractLinksDeleteOpenButton = document.querySelector(
            "[data-contract-links-delete-open]"
        );

        const contractLinksDeleteConfirmButton = document.querySelector(
            "[data-contract-links-delete-confirm]"
        );

        if (
            contractLinksDeleteForm &&
            contractLinksDeleteModal &&
            contractLinksDeleteOpenButton &&
            contractLinksDeleteConfirmButton
        ) {
            function openContractLinksDeleteConfirmation() {
                const selected = contractLinksDeleteForm.querySelectorAll(
                    'input[name="SelectedLinks"]:checked'
                );

                if (selected.length === 0) {
                    window.showSharedMessage(
                        "warning",
                        "Please select at least one record to delete."
                    );
                    return;
                }

                contractLinksDeleteModal.classList.remove("hidden");
                contractLinksDeleteModal.style.display = "flex";
                contractLinksDeleteModal.setAttribute("aria-hidden", "false");

                contractLinksDeleteConfirmButton.focus();
            }

            function closeContractLinksDeleteConfirmation() {
                contractLinksDeleteModal.classList.add("hidden");
                contractLinksDeleteModal.style.display = "none";
                contractLinksDeleteModal.setAttribute("aria-hidden", "true");
            }

            contractLinksDeleteOpenButton.addEventListener("click", function () {
                openContractLinksDeleteConfirmation();
            });

            contractLinksDeleteConfirmButton.addEventListener("click", function () {
                closeContractLinksDeleteConfirmation();
                contractLinksDeleteForm.requestSubmit();
            });

            contractLinksDeleteModal.addEventListener("click", function (event) {
                if (event.target === contractLinksDeleteModal) {
                    closeContractLinksDeleteConfirmation();
                }
            });
        }

        const contractLinksRefresh = document.querySelector(
            "[data-contract-links-refresh]"
        );

        if (contractLinksRefresh) {
            contractLinksRefresh.addEventListener("click", function () {
                reloadPage();
            });
        }

        /*
         * Data tables (all pages)
         *
         * Every table that has header cells is placed in a .table-scroll box.
         * When the window is narrow only the table slides sideways (scrollbar
         * right under the table); the count, buttons and pagination below it
         * stay in place. Owner Links already has its own box, so it is left as is.
         */

        document.querySelectorAll(".content table").forEach(function (table) {
            if (
                !table.querySelector("th") ||
                table.parentElement.closest("table") ||
                table.closest(
                    ".table-scroll, .owner-record-table-wrapper, .error-table-container"
                )
            ) {
                return;
            }

            const box = document.createElement("div");
            box.className = "table-scroll";
            table.parentNode.insertBefore(box, table);
            box.appendChild(table);
        });

        clearUnsetDates(document);

        /*
         * Delete confirmation: backdrop and Cancel close it.
         * Yes, Delete is handled by the page-specific confirmation handler.
         */

        const deleteModal = document.getElementById("deleteConfirmModal");

        if (deleteModal) {
            deleteModal.querySelectorAll(
                ".confirm-cancel, [data-delete-cancel]"
            ).forEach(function (button) {
                button.addEventListener("click", function (event) {
                    event.preventDefault();
                    deleteModal.classList.add("hidden");
                    deleteModal.style.display = "none";
                    deleteModal.setAttribute("aria-hidden", "true");
                });
            });

            deleteModal.addEventListener("click", function (event) {
                if (event.target === deleteModal) {
                    deleteModal.classList.add("hidden");
                    deleteModal.style.display = "none";
                    deleteModal.setAttribute("aria-hidden", "true");
                }
            });
        }
    }

    /*
     * Page navigation without reloading the layout
     *
     * The header, the info bar, the menu and the footer are loaded once.
     * Links and forms inside the menu and the page ask the server for the
     * next page in the background and only the page area (.content) is
     * replaced. Table paging keeps the scroll position, so only the table
     * seems to change. The browser's Back / Forward buttons work as usual.
     *
     * Not handled here (the browser does them as before): Logout, downloads
     * and exports, links that open in a new tab, and answers that are not a
     * page of this layout (for example the login page after a time out).
     */

    const nav = { controller: null, posting: false, loadingTimer: null, hideTimer: null };
    const progressBar = document.createElement("div");

    progressBar.className = "nav-progress";
    progressBar.setAttribute("aria-hidden", "true");

    const progressHost = document.querySelector(".wrapper");

    if (progressHost) {
        progressHost.appendChild(progressBar);
    }

    function startProgress() {
        window.clearTimeout(nav.hideTimer);
        progressBar.classList.remove("done");
        progressBar.classList.remove("run");
        void progressBar.offsetWidth; // restart the animation
        progressBar.classList.add("run");

        window.clearTimeout(nav.loadingTimer);

        // a quick answer does not flash; a slow one dims the page a little
        nav.loadingTimer = window.setTimeout(function () {
            if (contentArea) {
                contentArea.classList.add("is-loading");
                contentArea.setAttribute("aria-busy", "true");
            }
        }, 160);
    }

    function stopProgress() {
        window.clearTimeout(nav.loadingTimer);

        if (contentArea) {
            contentArea.classList.remove("is-loading");
            contentArea.removeAttribute("aria-busy");
        }

        progressBar.classList.add("done");

        nav.hideTimer = window.setTimeout(function () {
            progressBar.classList.remove("run");
            progressBar.classList.remove("done");
        }, 350);
    }

    function sameOriginUrl(href) {
        try {
            const url = new URL(href, window.location.href);
            return url.origin === window.location.origin ? url : null;
        } catch (error) {
            return null;
        }
    }

    function isDownloadLike(text) {
        return /download|export/i.test(text || "");
    }

    // <script> tags that arrive with the new page must be started again
    function activateScripts(root) {
        root.querySelectorAll("script").forEach(function (old) {
            const script = document.createElement("script");

            Array.prototype.forEach.call(old.attributes, function (attribute) {
                script.setAttribute(attribute.name, attribute.value);
            });

            script.text = old.textContent;
            script.async = false;
            old.parentNode.replaceChild(script, old);
        });
    }

    async function saveDownloadedFile(response) {
        const blob = await response.blob();
        const disposition = response.headers.get("content-disposition") || "";
        const found = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition);
        let name = "download";

        if (found) {
            try {
                name = decodeURIComponent(found[1]);
            } catch (error) {
                name = found[1];
            }
        }

        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = name;
        document.body.appendChild(link);
        link.click();
        link.remove();

        window.setTimeout(function () {
            URL.revokeObjectURL(link.href);
        }, 10000);
    }

    // options: method, body, history ("push" | "replace" | null), keepScroll
    async function loadPage(url, options) {
        options = options || {};

        const method = (options.method || "GET").toUpperCase();

        if (!contentArea) {
            if (method === "GET") {
                window.location.assign(url);
            }
            return;
        }

        if (method !== "GET" && nav.posting) {
            return; // a save is already on its way
        }

        if (nav.controller) {
            nav.controller.abort();
        }

        const controller = new AbortController();
        nav.controller = controller;
        nav.posting = method !== "GET";

        startProgress();

        let response;

        try {
            response = await fetch(url, {
                method: method,
                body: options.body,
                credentials: "same-origin",
                cache: method === "GET" ? "no-store" : "default",
                headers: { "X-Requested-With": "XMLHttpRequest" },
                signal: controller.signal
            });
        } catch (error) {
            if (nav.controller === controller) {
                nav.controller = null;
                nav.posting = false;
                stopProgress();
            }

            if (!error || error.name !== "AbortError") {
                window.showSharedMessage(
                    "error",
                    "The page could not be loaded. Please check your connection and try again."
                );
            }
            return;
        }

        const finalUrl = new URL(response.url, window.location.href);
        const type = (response.headers.get("content-type") || "").toLowerCase();

        function finish() {
            if (nav.controller === controller) {
                nav.controller = null;
                nav.posting = false;
                stopProgress();
            }
        }

        // a file instead of a page
        if (type.indexOf("text/html") === -1) {
            if (method === "GET") {
                controller.abort();
                finish();
                window.location.assign(finalUrl.href);
                return;
            }

            try {
                await saveDownloadedFile(response);
            } catch (error) {
                window.showSharedMessage("error", "The file could not be downloaded. Please try again.");
            }

            finish();
            return;
        }

        let text;

        try {
            text = await response.text();
        } catch (error) {
            finish();

            if (!error || error.name !== "AbortError") {
                window.showSharedMessage(
                    "error",
                    "The page could not be loaded. Please check your connection and try again."
                );
            }
            return;
        }

        if (nav.controller !== controller) {
            return; // a newer request has taken over
        }

        const doc = new DOMParser().parseFromString(text, "text/html");
        const fresh = doc.querySelector(".wrapper > .content");

        // another layout (login page, plain error page): let the browser show it
        if (!fresh || !doc.getElementById("sidebar")) {
            nav.controller = null;
            nav.posting = false;
            window.location.assign(finalUrl.href);
            return;
        }

        if (typeof window.cibClosePanels === "function") {
            window.cibClosePanels();
        }

        document.querySelectorAll(".shared-dynamic-message").forEach(function (popup) {
            popup.remove();
        });

        const previousScroll = contentArea.scrollTop;

        if (doc.title) {
            document.title = doc.title;
        }

        if (options.history) {
            const samePlace = finalUrl.href === window.location.href;

            if (options.history === "push" && !samePlace) {
                window.history.pushState({ cib: true }, "", finalUrl.href);
            } else {
                window.history.replaceState({ cib: true }, "", finalUrl.href);
            }
        }

        contentArea.innerHTML = fresh.innerHTML;
        activateScripts(contentArea);
        contentArea.scrollTop = options.keepScroll ? previousScroll : 0;

        // a soft fade-in; table paging stays still
        contentArea.classList.remove("page-enter");

        if (!options.keepScroll) {
            void contentArea.offsetWidth;
            contentArea.classList.add("page-enter");
        }

        highlightMenu();

        // starts the page code again (messages, delete dialogs, dates, ...)
        document.dispatchEvent(new Event("DOMContentLoaded"));

        if (typeof window.cibEnhanceDates === "function") {
            window.cibEnhanceDates();
        }

        finish();

        if (!options.keepScroll) {
            contentArea.setAttribute("tabindex", "-1");
            contentArea.focus({ preventScroll: true });
        }
    }

    window.cibReload = function () {
        loadPage(window.location.href, { history: "replace", keepScroll: true });
    };

    window.cibNavigate = function (url) {
        loadPage(url, { history: "push" });
    };

    if (contentArea) {
        window.history.replaceState({ cib: true }, "", window.location.href);

        document.addEventListener("click", function (event) {
            if (
                event.defaultPrevented ||
                event.button !== 0 ||
                event.metaKey || event.ctrlKey || event.shiftKey || event.altKey
            ) {
                return;
            }

            const link = event.target.closest ? event.target.closest("a[href]") : null;

            if (!link || !link.closest(".wrapper")) {
                return;
            }

            if (
                (link.target && link.target !== "_self") ||
                link.hasAttribute("download") ||
                link.hasAttribute("data-no-ajax")
            ) {
                return;
            }

            const raw = link.getAttribute("href");

            if (!raw || raw.charAt(0) === "#" || /^(javascript|mailto|tel):/i.test(raw)) {
                return;
            }

            const url = sameOriginUrl(link.href);

            if (
                !url ||
                isDownloadLike(url.pathname + url.search) ||
                /\/(logout|login)(\/|$)/i.test(url.pathname) ||
                /\.[a-z0-9]{2,5}$/i.test(url.pathname)
            ) {
                return;
            }

            event.preventDefault();

            // table paging stays where it is on the page
            const paging = !!link.closest(".pagination, [class*='pagination']");

            loadPage(url.href, { history: "push", keepScroll: paging });
        });

        // runs after the date restore above, so the real values are sent
        document.addEventListener("submit", function (event) {
            const form = event.target;

            if (
                event.defaultPrevented ||
                !form ||
                form.tagName !== "FORM" ||
                !form.closest(".wrapper") ||
                (form.target && form.target !== "_self") ||
                form.hasAttribute("data-no-ajax")
            ) {
                return;
            }

            const submitter = event.submitter || null;
            const method = (
                (submitter && submitter.getAttribute("formmethod")) ||
                form.getAttribute("method") ||
                "get"
            ).toUpperCase();

            const action =
                (submitter && submitter.getAttribute("formaction")) ||
                form.getAttribute("action") ||
                window.location.href;

            const url = sameOriginUrl(action);

            if (!url || (method !== "GET" && method !== "POST")) {
                return;
            }

            const hint = url.pathname + url.search + " " +
                (submitter ? (submitter.id || "") + " " + (submitter.name || "") + " " + (submitter.value || "") : "");

            if (isDownloadLike(hint)) {
                return;
            }

            event.preventDefault();

            const data = submitter ? new FormData(form, submitter) : new FormData(form);

            if (method === "GET") {
                const params = new URLSearchParams();

                data.forEach(function (value, key) {
                    if (typeof value === "string") {
                        params.append(key, value);
                    }
                });

                url.search = params.toString();
                loadPage(url.href, { history: "push" });
            } else {
                loadPage(url.href, { method: "POST", body: data, history: "push" });
            }
        });

        window.addEventListener("popstate", function (event) {
            if (event.state && event.state.cib) {
                loadPage(window.location.href, { history: null });
            }
        });
    }

    window.cibInitPage = initPage;
    initPage();

});

/*
 * Smooth dropdowns and calendar (all pages)
 *
 * The real <select> and <input type="date"> stay in the page and stay the
 * source of truth (saving, validation and server code are untouched). When a
 * dropdown or the calendar icon is clicked, a styled list / calendar opens
 * instead of the browser's plain one. Choosing a value sets the real field
 * and fires the normal "input" and "change" events.
 *
 * Date fields: the browser's date field selects a whole month / day / year
 * at a time. Here each date field is shown as an ordinary text box
 * (mm/dd/yyyy) with a normal cursor: click anywhere, type, delete one
 * character, select everything and delete. The real date field stays hidden
 * in the page and always holds the yyyy-mm-dd value that is saved.
 *
 * Keyboard: Space, Alt+Down or F4 opens; arrows, Home/End, typing, Enter and
 * Escape work in the list. In the calendar: arrows move by day or week,
 * PageUp/PageDown by month (Shift = year), Enter picks, Escape closes.
 * Touch screens keep the browser's own pickers.
 */
(function () {
    "use strict";

    var MONTHS = ["January", "February", "March", "April", "May", "June",
        "July", "August", "September", "October", "November", "December"];
    var DOW = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
    var ICON_ZONE = 30; // px from the right edge of a date field
    var coarse = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
    var current = null; // the open panel

    function el(tag, cls, text) {
        var node = document.createElement(tag);
        if (cls) { node.className = cls; }
        if (text != null) { node.textContent = text; }
        return node;
    }

    function canSelect(select) {
        return select && select.tagName === "SELECT" && !coarse &&
            !select.multiple && !(select.size > 1) && !select.disabled &&
            !select.hasAttribute("data-native-select");
    }

    function canPick(proxy) {
        return proxy && proxy.classList && proxy.classList.contains("cd-date-input") &&
            !proxy.disabled && !proxy.readOnly;
    }

    /* ---------- shared open / close / position ---------- */

    function closeCurrent(returnFocus) {
        if (!current) { return; }

        var c = current;
        current = null;

        c.anchor.removeAttribute("aria-expanded");
        c.panel.classList.remove("cd-open");

        window.setTimeout(function () {
            if (c.panel.parentNode) { c.panel.parentNode.removeChild(c.panel); }
        }, 170);

        if (returnFocus) { c.anchor.focus(); }
    }

    function place(c) {
        var r = c.anchor.getBoundingClientRect();
        var vw = document.documentElement.clientWidth;
        var vh = window.innerHeight;
        var p = c.panel;

        if (r.bottom < 0 || r.top > vh || r.right < 0 || r.left > vw) {
            closeCurrent(false);
            return;
        }

        if (c.list) {
            p.style.minWidth = r.width + "px";
            c.list.style.maxHeight = "";
        }

        p.style.left = "0px";
        p.style.top = "0px";

        var pw = p.offsetWidth;
        var ph = p.offsetHeight;
        var gap = 4;
        var below = vh - r.bottom - gap - 8;
        var above = r.top - gap - 8;
        var up = ph > below && above > below;

        if (c.list) {
            var chrome = ph - c.list.offsetHeight;
            var space = (up ? above : below) - chrome;
            c.list.style.maxHeight = Math.max(120, Math.min(264, space)) + "px";
            ph = p.offsetHeight;
        }

        p.style.left = Math.min(Math.max(8, r.left), Math.max(8, vw - pw - 8)) + "px";
        p.style.top = Math.max(8, up ? r.top - gap - ph : r.bottom + gap) + "px";
        p.classList.toggle("cd-up", up);
    }

    function show(c) {
        current = c;
        c.anchor.setAttribute("aria-expanded", "true");
        document.body.appendChild(c.panel);
        // keep focus where it is when the panel is clicked
        c.panel.addEventListener("mousedown", function (e) { e.preventDefault(); });
        place(c);
        window.requestAnimationFrame(function () { c.panel.classList.add("cd-open"); });
    }

    /* ---------- dropdown list ---------- */

    function openSelect(select) {
        closeCurrent(false);

        var panel = el("div", "cd-panel cd-select-panel");
        panel.setAttribute("role", "listbox");

        var list = el("div", "cd-list");
        panel.appendChild(list);

        var items = [];
        var c = { kind: "select", anchor: select, panel: panel, list: list, items: items, active: -1, typed: "", typedAt: 0 };

        function setActive(index, scroll) {
            if (c.active >= 0 && items[c.active]) {
                items[c.active].node.classList.remove("cd-active");
            }
            c.active = index;
            if (index < 0 || !items[index]) { return; }
            var node = items[index].node;
            node.classList.add("cd-active");
            if (scroll) {
                if (node.offsetTop < list.scrollTop + 5) {
                    list.scrollTop = node.offsetTop - 5;
                } else if (node.offsetTop + node.offsetHeight > list.scrollTop + list.clientHeight - 5) {
                    list.scrollTop = node.offsetTop + node.offsetHeight - list.clientHeight + 5;
                }
            }
        }

        function addOption(opt) {
            var node = el("div", "cd-opt");
            node.setAttribute("role", "option");
            node.appendChild(el("span", "", opt.text === "" ? " " : opt.text));

            if (opt.value === "") { node.classList.add("cd-placeholder"); }
            if (opt.disabled) { node.classList.add("cd-disabled"); }
            if (opt.selected) {
                node.classList.add("cd-selected");
                node.setAttribute("aria-selected", "true");
            }

            var index = items.length;
            items.push({ opt: opt, node: node });

            node.addEventListener("mousemove", function () {
                if (!opt.disabled && c.active !== index) { setActive(index, false); }
            });
            node.addEventListener("click", function () { choose(index); });
            list.appendChild(node);
        }

        Array.prototype.forEach.call(select.children, function (child) {
            if (child.tagName === "OPTGROUP") {
                list.appendChild(el("div", "cd-group", child.label));
                Array.prototype.forEach.call(child.children, function (o) {
                    if (o.tagName === "OPTION") { addOption(o); }
                });
            } else if (child.tagName === "OPTION") {
                addOption(child);
            }
        });

        c.setActive = setActive;

        function choose(index) {
            var item = items[index];
            if (!item || item.opt.disabled) { return; }

            var changed = select.selectedIndex !== item.opt.index;
            select.selectedIndex = item.opt.index;

            if (changed) {
                select.dispatchEvent(new Event("input", { bubbles: true }));
                select.dispatchEvent(new Event("change", { bubbles: true }));
            }
            closeCurrent(true);
        }

        c.choose = choose;

        show(c);

        var start = -1;
        items.forEach(function (item, i) { if (item.opt.selected) { start = i; } });
        if (start < 0) { start = nextEnabled(c, -1, 1); }
        setActive(start, false);

        if (start >= 0) {
            var n = items[start].node;
            list.scrollTop = Math.max(0, n.offsetTop - (list.clientHeight - n.offsetHeight) / 2);
        }
    }

    function nextEnabled(c, from, step) {
        var i = from + step;
        while (i >= 0 && i < c.items.length) {
            if (!c.items[i].opt.disabled) { return i; }
            i += step;
        }
        return -1;
    }

    function selectKey(e, c) {
        var key = e.key;
        var i;

        if (key === "ArrowDown" || key === "ArrowUp") {
            i = nextEnabled(c, c.active, key === "ArrowDown" ? 1 : -1);
            if (i >= 0) { c.setActive(i, true); }
            e.preventDefault();
        } else if (key === "Home" || key === "End") {
            i = key === "Home" ? nextEnabled(c, -1, 1) : nextEnabled(c, c.items.length, -1);
            if (i >= 0) { c.setActive(i, true); }
            e.preventDefault();
        } else if (key === "PageDown" || key === "PageUp") {
            var step = key === "PageDown" ? 1 : -1;
            i = c.active;
            for (var k = 0; k < 8; k++) {
                var nx = nextEnabled(c, i, step);
                if (nx < 0) { break; }
                i = nx;
            }
            if (i >= 0) { c.setActive(i, true); }
            e.preventDefault();
        } else if (key === "Enter" || (key === " " && !c.typed)) {
            if (c.active >= 0) { c.choose(c.active); }
            e.preventDefault();
        } else if (key === "Tab") {
            closeCurrent(false);
        } else if (key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) {
            var now = Date.now();
            c.typed = (now - c.typedAt > 700 ? "" : c.typed) + key.toLowerCase();
            c.typedAt = now;
            window.setTimeout(function () { if (Date.now() - c.typedAt >= 700) { c.typed = ""; } }, 750);

            var total = c.items.length;
            for (var n = 1; n <= total; n++) {
                var idx = (c.active + (c.typed.length > 1 ? 0 : n) + total + (c.typed.length > 1 ? n - 1 : 0)) % total;
                var item = c.items[idx];
                if (!item.opt.disabled && item.opt.text.trim().toLowerCase().indexOf(c.typed) === 0) {
                    c.setActive(idx, true);
                    break;
                }
            }
            e.preventDefault();
        }
    }

    /* ---------- calendar ---------- */

    function pad(n, len) { var s = String(n); while (s.length < len) { s = "0" + s; } return s; }
    function leap(y) { return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; }
    function dim(y, m) { return [31, leap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m]; }
    function utc(y, m, d) { var dt = new Date(0); dt.setUTCFullYear(y, m, d); return dt; }
    function dow(y, m, d) { return utc(y, m, d).getUTCDay(); }
    function cmp(a, b) { return (a.y - b.y) || (a.m - b.m) || (a.d - b.d); }
    function same(a, b) { return !!a && !!b && cmp(a, b) === 0; }
    function toISO(o) { return pad(o.y, 4) + "-" + pad(o.m + 1, 2) + "-" + pad(o.d, 2); }

    function parseISO(text) {
        var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text || "");
        if (!m) { return null; }
        var o = { y: +m[1], m: +m[2] - 1, d: +m[3] };
        return o.y >= 1 && o.m >= 0 && o.m < 12 && o.d >= 1 && o.d <= dim(o.y, o.m) ? o : null;
    }

    function todayObj() {
        var n = new Date();
        return { y: n.getFullYear(), m: n.getMonth(), d: n.getDate() };
    }

    function addDays(o, n) {
        var dt = utc(o.y, o.m, o.d + n);
        return { y: dt.getUTCFullYear(), m: dt.getUTCMonth(), d: dt.getUTCDate() };
    }

    function addMonths(o, n) {
        var total = o.y * 12 + o.m + n;
        var y = Math.floor(total / 12);
        var m = total - y * 12;
        return { y: y, m: m, d: Math.min(o.d, dim(y, m)) };
    }

    var ARROW_L = "M15 6l-6 6 6 6";
    var ARROW_R = "M9 6l6 6-6 6";

    function navButton(path, label, disabled, onClick) {
        var b = el("button", "cd-nav");
        b.type = "button";
        b.setAttribute("aria-label", label);
        b.disabled = !!disabled;
        b.innerHTML = '<svg viewBox="0 0 24 24"><path d="' + path + '"/></svg>';
        b.addEventListener("click", onClick);
        return b;
    }

    function openCalendar(input, proxy, byMouse) {
        closeCurrent(false);

        var tdy = todayObj();
        var sel = parseISO(input.value);
        var min = parseISO(input.min);
        var max = parseISO(input.max);

        function inRange(o) {
            return o.y >= 1 && o.y <= 9999 &&
                (!min || cmp(o, min) >= 0) && (!max || cmp(o, max) <= 0);
        }

        function clampTo(o) {
            if (min && cmp(o, min) < 0) { return min; }
            if (max && cmp(o, max) > 0) { return max; }
            return o;
        }

        var start = clampTo(sel || tdy);
        var st = { view: "days", y: start.y, m: start.m, focus: start };

        var panel = el("div", "cd-panel cd-cal");
        panel.setAttribute("role", "dialog");
        panel.setAttribute("aria-label", "Choose date");

        var c = { kind: "date", anchor: proxy, panel: panel };

        if (byMouse) { panel.classList.add("cd-mouse"); }

        function setValue(text) {
            if (input.value !== text) {
                input.value = text;
                input.dispatchEvent(new Event("input", { bubbles: true }));
                input.dispatchEvent(new Event("change", { bubbles: true }));
            }
            proxy._cdSync();
        }

        function pick(o) {
            if (!inRange(o)) { return; }
            setValue(toISO(o));
            closeCurrent(true);
        }

        function render(focusDay) {
            panel.textContent = "";

            var head = el("div", "cd-head");
            var body = el("div", "cd-body");
            var title;

            if (st.view === "days") {
                var prevLast = addDays({ y: st.y, m: st.m, d: 1 }, -1);
                var nextFirst = addDays({ y: st.y, m: st.m, d: dim(st.y, st.m) }, 1);

                head.appendChild(navButton(ARROW_L, "Previous month",
                    st.y === 1 && st.m === 0 || (min && cmp(prevLast, min) < 0),
                    function () { var t = addMonths({ y: st.y, m: st.m, d: 1 }, -1); st.y = t.y; st.m = t.m; render(); }));

                title = el("button", "cd-title", MONTHS[st.m] + " " + st.y);
                title.type = "button";
                title.addEventListener("click", function () { st.view = "months"; render(); });
                head.appendChild(title);

                head.appendChild(navButton(ARROW_R, "Next month",
                    st.y === 9999 && st.m === 11 || (max && cmp(nextFirst, max) > 0),
                    function () { var t = addMonths({ y: st.y, m: st.m, d: 1 }, 1); st.y = t.y; st.m = t.m; render(); }));

                var grid = el("div", "cd-grid");
                DOW.forEach(function (name) { grid.appendChild(el("div", "cd-dow", name)); });

                var first = { y: st.y, m: st.m, d: 1 };
                var cell = addDays(first, -dow(st.y, st.m, 1));

                for (var i = 0; i < 42; i++) {
                    (function (date) {
                        var b = el("button", "cd-day", String(date.d));
                        b.type = "button";
                        b.tabIndex = same(date, st.focus) ? 0 : -1;
                        b.setAttribute("aria-label", MONTHS[date.m] + " " + date.d + ", " + date.y);
                        if (date.m !== st.m) { b.classList.add("cd-other"); }
                        if (same(date, tdy)) { b.classList.add("cd-today"); }
                        if (same(date, sel)) { b.classList.add("cd-sel"); b.setAttribute("aria-pressed", "true"); }
                        if (!inRange(date)) { b.disabled = true; }
                        b.addEventListener("click", function () { pick(date); });
                        grid.appendChild(b);
                    })(cell);
                    cell = addDays(cell, 1);
                }

                body.appendChild(grid);
            } else if (st.view === "months") {
                head.appendChild(navButton(ARROW_L, "Previous year", st.y <= 1,
                    function () { st.y--; render(); }));

                title = el("button", "cd-title", String(st.y));
                title.type = "button";
                title.addEventListener("click", function () { st.view = "years"; render(); });
                head.appendChild(title);

                head.appendChild(navButton(ARROW_R, "Next year", st.y >= 9999,
                    function () { st.y++; render(); }));

                var mg = el("div", "cd-grid cd-big");
                MONTHS.forEach(function (name, mi) {
                    var b = el("button", "cd-cell", name.slice(0, 3));
                    b.type = "button";
                    if (tdy.y === st.y && tdy.m === mi) { b.classList.add("cd-today"); }
                    if (sel && sel.y === st.y && sel.m === mi) { b.classList.add("cd-sel"); }
                    var firstOf = { y: st.y, m: mi, d: 1 };
                    var lastOf = { y: st.y, m: mi, d: dim(st.y, mi) };
                    if ((min && cmp(lastOf, min) < 0) || (max && cmp(firstOf, max) > 0)) { b.disabled = true; }
                    b.addEventListener("click", function () {
                        st.m = mi;
                        st.focus = clampTo({ y: st.y, m: mi, d: Math.min(st.focus.d, dim(st.y, mi)) });
                        st.view = "days";
                        render(true);
                    });
                    mg.appendChild(b);
                });
                body.appendChild(mg);
            } else {
                var from = Math.floor((st.y - 1) / 12) * 12 + 1;

                head.appendChild(navButton(ARROW_L, "Previous years", from <= 1,
                    function () { st.y = Math.max(1, st.y - 12); render(); }));

                title = el("button", "cd-title", from + " – " + Math.min(9999, from + 11));
                title.type = "button";
                title.disabled = true;
                head.appendChild(title);

                head.appendChild(navButton(ARROW_R, "Next years", from + 12 > 9999,
                    function () { st.y = Math.min(9999, st.y + 12); render(); }));

                var yg = el("div", "cd-grid cd-big");
                for (var y = from; y < from + 12; y++) {
                    (function (year) {
                        var b = el("button", "cd-cell", String(year));
                        b.type = "button";
                        if (year > 9999) { b.disabled = true; }
                        if (tdy.y === year) { b.classList.add("cd-today"); }
                        if (sel && sel.y === year) { b.classList.add("cd-sel"); }
                        if ((min && year < min.y) || (max && year > max.y)) { b.disabled = true; }
                        b.addEventListener("click", function () { st.y = year; st.view = "months"; render(); });
                        yg.appendChild(b);
                    })(y);
                }
                body.appendChild(yg);
            }

            var foot = el("div", "cd-foot");
            var todayBtn = el("button", "cd-link", "Today");
            todayBtn.type = "button";
            todayBtn.disabled = !inRange(tdy);
            todayBtn.addEventListener("click", function () { pick(tdy); });
            var clearBtn = el("button", "cd-link", "Clear");
            clearBtn.type = "button";
            clearBtn.addEventListener("click", function () { setValue(""); closeCurrent(true); });
            foot.appendChild(todayBtn);
            foot.appendChild(clearBtn);

            panel.appendChild(head);
            panel.appendChild(body);
            panel.appendChild(foot);

            if (focusDay) {
                var target = panel.querySelector(".cd-day[tabindex=\"0\"]") || panel.querySelector(".cd-cell:not(:disabled)");
                if (target) { target.focus(); }
            }
        }

        panel.addEventListener("keydown", function (e) {
            panel.classList.remove("cd-mouse");
            if (st.view !== "days" || !e.target.classList || !e.target.classList.contains("cd-day")) { return; }

            var f = st.focus;
            var n;

            switch (e.key) {
                case "ArrowLeft": n = addDays(f, -1); break;
                case "ArrowRight": n = addDays(f, 1); break;
                case "ArrowUp": n = addDays(f, -7); break;
                case "ArrowDown": n = addDays(f, 7); break;
                case "Home": n = addDays(f, -dow(f.y, f.m, f.d)); break;
                case "End": n = addDays(f, 6 - dow(f.y, f.m, f.d)); break;
                case "PageUp": n = addMonths(f, e.shiftKey ? -12 : -1); break;
                case "PageDown": n = addMonths(f, e.shiftKey ? 12 : 1); break;
                default: return;
            }

            e.preventDefault();

            if (n.y < 1 || n.y > 9999) { return; }
            n = clampTo(n);
            st.focus = n;
            st.y = n.y;
            st.m = n.m;
            render(true);
        });

        // leaving the calendar with Tab closes it
        panel.addEventListener("focusout", function (e) {
            if (current === c && e.relatedTarget && !panel.contains(e.relatedTarget) && e.relatedTarget !== proxy) {
                closeCurrent(false);
            }
        });

        render(false);
        show(c);
        render(true);
    }

    /* ---------- date text box ---------- */

    function isoToText(value) {
        var o = parseISO(value);
        return o ? pad(o.m + 1, 2) + "/" + pad(o.d, 2) + "/" + pad(o.y, 4) : "";
    }

    function enhanceDate(input) {
        if (input._cdProxy || coarse || input.hasAttribute("data-native-date")) { return; }

        var PH = ["mm", "dd", "yyyy"];
        var MAX = [2, 2, 4];
        var segs = ["", "", ""]; // the digits typed in month, day and year

        var proxy = document.createElement("input");
        proxy.type = "text";
        proxy.className = (input.className ? input.className + " " : "") + "cd-date-input";
        proxy.autocomplete = "off";
        proxy.inputMode = "numeric";
        proxy.spellcheck = false;
        proxy.readOnly = input.readOnly;
        proxy.disabled = input.disabled;
        if (input.title) { proxy.title = input.title; }
        proxy.setAttribute("aria-label", input.getAttribute("aria-label") || "Date (mm/dd/yyyy)");
        proxy._cdSource = input;

        input._cdProxy = proxy;
        input.classList.add("cd-date-source");
        input.tabIndex = -1;
        input.setAttribute("aria-hidden", "true");
        input.parentNode.insertBefore(proxy, input);

        // a label or script that focuses the real field lands in the text box
        input.addEventListener("focus", function () { proxy.focus(); });

        /* the text is always  mm/dd/yyyy  with typed parts replacing their placeholder */

        function segText(i) { return segs[i] || PH[i]; }
        function build() { return segText(0) + "/" + segText(1) + "/" + segText(2); }

        function segStart(i) {
            var s = 0;
            for (var k = 0; k < i; k++) { s += segText(k).length + 1; }
            return s;
        }

        function segAt(pos) {
            var end0 = segText(0).length;
            var end1 = end0 + 1 + segText(1).length;
            return pos <= end0 ? 0 : (pos <= end1 ? 1 : 2);
        }

        // where the cursor is inside a part; it may sit between the letters of mm / dd / yyyy
        function offAt(i, pos) {
            return Math.max(0, Math.min(pos - segStart(i), segText(i).length));
        }

        // position among the typed digits (an empty part has none)
        function dataOff(i, off) {
            return Math.min(off, segs[i].length);
        }

        // a single digit month / day gets its leading zero once the cursor leaves it
        function padOthers(keep) {
            for (var k = 0; k < 2; k++) {
                if (k !== keep && segs[k].length === 1) {
                    segs[k] = segs[k] === "0" ? "" : "0" + segs[k];
                }
            }
        }

        function currentISO() {
            if (!segs[0] || !segs[1] || segs[2].length !== 4) { return ""; }
            var o = { y: +segs[2], m: +segs[0] - 1, d: +segs[1] };
            if (o.y < 1 || o.m < 0 || o.m > 11 || o.d < 1 || o.d > dim(o.y, o.m)) { return ""; }
            var min = parseISO(input.min);
            var max = parseISO(input.max);
            if ((min && cmp(o, min) < 0) || (max && cmp(o, max) > 0)) { return ""; }
            return toISO(o);
        }

        function toSource() {
            var iso = currentISO();
            if (input.value !== iso) {
                input.value = iso;
                input.dispatchEvent(new Event("input", { bubbles: true }));
                input.dispatchEvent(new Event("change", { bubbles: true }));
            }
        }

        function render(i, off) {
            padOthers(i);
            proxy.value = build();
            proxy.classList.toggle("cd-empty", !segs[0] && !segs[1] && !segs[2]);
            if (i != null && document.activeElement === proxy) {
                var p = segStart(i) + Math.min(off, segText(i).length);
                proxy.setSelectionRange(p, p);
            }
            toSource();
        }

        function loadISO(value) {
            var o = parseISO(value);
            segs = o ? [pad(o.m + 1, 2), pad(o.d, 2), pad(o.y, 4)] : ["", "", ""];
        }

        function fromSource() {
            loadISO(input.value);
            proxy.value = build();
            proxy.classList.toggle("cd-empty", !segs[0] && !segs[1] && !segs[2]);
            proxy.classList.remove("cd-invalid");
        }

        // pasted / autofilled text: 12/25/2020, 2020-12-25 or just digits
        function loadText(text) {
            var t = String(text).trim();
            var m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(t);

            if (m) {
                segs = [m[2].slice(0, 2), m[3].slice(0, 2), m[1]];
                return;
            }

            m = /^(\d{0,2}|mm)\D(\d{0,2}|dd)\D(\d{0,4}|yyyy)$/.exec(t);

            if (m) {
                segs = [m[1].replace(/\D/g, ""), m[2].replace(/\D/g, ""), m[3].replace(/\D/g, "")];
                return;
            }

            var d = t.replace(/\D/g, "");
            segs = [d.slice(0, 2), d.slice(2, 4), d.slice(4, 8)];
        }

        /* editing, one part at a time */

        function typeDigit(ch, i, off) {
            for (; ;) {
                var cur = segs[i];
                var next;

                if (cur.length >= MAX[i]) {
                    next = ch; // a full part starts over
                    off = 0;
                } else {
                    next = cur.slice(0, off) + ch + cur.slice(off);
                }

                // a digit that cannot belong to this part moves on to the next one
                if (i < 2 && next.length === 2 && cur.length === 1 &&
                    +next > (i === 0 ? 12 : 31)) {
                    i++;
                    off = 0;
                    continue;
                }

                if (i < 2 && next === "00") { return; }

                segs[i] = next;
                off++;

                var done = next.length >= MAX[i] ||
                    (i === 0 && next.length === 1 && +next >= 2) ||
                    (i === 1 && next.length === 1 && +next >= 4);

                if (done && off === next.length && i < 2) {
                    render(i + 1, 0); // render adds the leading zero to a single digit
                } else {
                    render(i, off);
                }
                return;
            }
        }

        function backspace(i, off) {
            while (i >= 0) {
                if (off > 0) {
                    segs[i] = segs[i].slice(0, off - 1) + segs[i].slice(off);
                    render(i, off - 1);
                    return;
                }
                i--;
                if (i >= 0) { off = segs[i].length; }
            }
            render(0, 0);
        }

        // removes the typed digits that lie inside a selection
        function clearRange(a, z) {
            var first = null;

            for (var i = 0; i < 3; i++) {
                var s = segStart(i);
                var len = segs[i].length;
                var from = Math.max(a, s) - s;
                var to = Math.min(z, s + len) - s;

                if (len && to > from) {
                    segs[i] = segs[i].slice(0, from) + segs[i].slice(to);
                    if (first === null) { first = { i: i, off: from }; }
                }
            }

            return first || { i: segAt(a), off: offAt(segAt(a), a) };
        }

        function step(i, dir) {
            var n = segs[i] ? +segs[i] : null;
            var yr = segs[2].length === 4 ? +segs[2] : 2000;
            var mo = segs[0] ? Math.min(12, Math.max(1, +segs[0])) - 1 : 0;

            if (i === 0) {
                n = n === null ? (dir > 0 ? 1 : 12) : ((n - 1 + dir + 12) % 12) + 1;
                segs[0] = pad(n, 2);
            } else if (i === 1) {
                var days = dim(yr, mo);
                n = n === null ? (dir > 0 ? 1 : days) : ((n - 1 + dir + days) % days) + 1;
                segs[1] = pad(n, 2);
            } else {
                n = n === null ? new Date().getFullYear() : n + dir;
                segs[2] = pad(Math.min(9999, Math.max(1, n)), 4);
            }

            render(i, segs[i].length);
        }

        proxy.addEventListener("keydown", function (e) {
            if (proxy.readOnly || e.ctrlKey || e.metaKey || e.altKey) { return; }

            var a = proxy.selectionStart;
            var z = proxy.selectionEnd;
            var range = a !== z;
            var i = segAt(a);
            var off = offAt(i, a);
            var key = e.key;
            var c;

            if (/^\d$/.test(key)) {
                e.preventDefault();
                if (range) { c = clearRange(a, z); i = c.i; off = c.off; }
                typeDigit(key, i, dataOff(i, off));
                return;
            }

            switch (key) {
                case "Backspace":
                    e.preventDefault();
                    if (range) { c = clearRange(a, z); render(c.i, c.off); } else { backspace(i, dataOff(i, off)); }
                    break;

                case "Delete":
                    e.preventDefault();
                    if (range) {
                        c = clearRange(a, z);
                        render(c.i, c.off);
                    } else {
                        segs[i] = "";
                        render(i, 0);
                    }
                    break;

                case "ArrowLeft":
                    if (e.shiftKey) { return; }
                    e.preventDefault();
                    if (range) { render(segAt(a), offAt(segAt(a), a)); }
                    else if (off > 0) { render(i, off - 1); }
                    else if (i > 0) { render(i - 1, segText(i - 1).length); }
                    break;

                case "ArrowRight":
                    if (e.shiftKey) { return; }
                    e.preventDefault();
                    if (range) { render(segAt(z), offAt(segAt(z), z)); }
                    else if (off < segText(i).length) { render(i, off + 1); }
                    else if (i < 2) { render(i + 1, 0); }
                    break;

                case "Home":
                    if (e.shiftKey) { return; }
                    e.preventDefault();
                    render(0, 0);
                    break;

                case "End":
                    if (e.shiftKey) { return; }
                    e.preventDefault();
                    render(2, segText(2).length);
                    break;

                case "ArrowUp":
                case "ArrowDown":
                    e.preventDefault();
                    step(i, key === "ArrowUp" ? 1 : -1);
                    break;

                case "/":
                case "-":
                case ".":
                    e.preventDefault();
                    if (i < 2) { render(i + 1, 0); }
                    break;

                case "Tab":
                    // Tab walks month, day and year, then leaves the field
                    if (!e.shiftKey && i < 2) { e.preventDefault(); render(i + 1, segs[i + 1].length); }
                    else if (e.shiftKey && i > 0) { e.preventDefault(); render(i - 1, segs[i - 1].length); }
                    break;

                default:
                    if (key.length === 1) { e.preventDefault(); } // no letters
            }
        });

        // cut / autofill / drag-and-drop: read whatever text arrived
        proxy.addEventListener("input", function () {
            loadText(proxy.value);
            render(2, segs[2].length);
        });

        proxy.addEventListener("paste", function (e) {
            e.preventDefault();
            loadText((e.clipboardData || window.clipboardData).getData("text"));
            render(2, segs[2].length);
        });

        // a click puts the cursor exactly where it was clicked, even between the
        // letters of mm / dd / yyyy (nothing is highlighted); other parts get tidied
        proxy.addEventListener("mouseup", function () {
            if (proxy.selectionStart !== proxy.selectionEnd) { return; }
            var i = segAt(proxy.selectionStart);
            var off = offAt(i, proxy.selectionStart);
            var before = build();
            padOthers(i);
            if (build() !== before) { render(i, off); }
        });

        proxy.addEventListener("focus", function () {
            proxy.classList.remove("cd-invalid");
            if (!proxy._cdMouse) { proxy.setSelectionRange(0, 0); }
        });

        proxy.addEventListener("mousedown", function () {
            proxy._cdMouse = true;
            window.setTimeout(function () { proxy._cdMouse = false; }, 0);
        });

        proxy.addEventListener("blur", function () {
            padOthers(-1);
            proxy.value = build();
            var iso = currentISO();

            if (iso) {
                fromSource();
                loadISO(iso);
                proxy.value = build();
                proxy.classList.remove("cd-invalid");
                proxy.title = input.title || "";
            } else if ((segs[0] || segs[1] || segs[2]) && !(current && current.anchor === proxy)) {
                proxy.classList.add("cd-invalid");
                proxy.title = "Enter a valid date (mm/dd/yyyy)";
            } else {
                proxy.classList.remove("cd-invalid");
                proxy.title = input.title || "";
            }
        });

        proxy._cdSync = fromSource;
        fromSource();
    }

    function enhanceDates() {
        document.querySelectorAll('input[type="date"]').forEach(enhanceDate);
    }

    function syncDates() {
        document.querySelectorAll("input.cd-date-source").forEach(function (input) {
            if (input._cdProxy) { input._cdProxy._cdSync(); }
        });
    }

    // used by the page navigation in the first part of this file
    window.cibEnhanceDates = enhanceDates;
    window.cibClosePanels = function () { closeCurrent(false); };

    // runs after the page's own start-up code (which empties 0001-01-01 dates)
    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", enhanceDates);
    } else {
        enhanceDates();
    }

    window.addEventListener("pageshow", function (e) { if (e.persisted) { syncDates(); } });
    document.addEventListener("reset", function () { window.setTimeout(syncDates, 0); });

    /* ---------- events ---------- */

    document.addEventListener("mousedown", function (e) {
        if (e.button !== 0) { return; }

        var t = e.target;

        if (current && !current.panel.contains(t) && t !== current.anchor) {
            closeCurrent(false);
        }

        var select = t.closest ? t.closest("select") : null;

        if (canSelect(select)) {
            e.preventDefault();
            select.focus();
            if (current && current.anchor === select) { closeCurrent(false); } else { openSelect(select); }
            return;
        }

        if (canPick(t)) {
            var r = t.getBoundingClientRect();
            if (e.clientX >= r.right - ICON_ZONE) {
                e.preventDefault();
                t.focus();
                if (current && current.anchor === t) { closeCurrent(false); } else { openCalendar(t._cdSource, t, true); }
            }
        }
    }, true);

    // Clicking the label of a dropdown (for="...") opens the same smooth list,
    // not the browser's own one.
    document.addEventListener("click", function (e) {
        var label = e.target && e.target.closest ? e.target.closest("label") : null;
        var control = label && label.control;

        if (control && canSelect(control) && e.target !== control) {
            e.preventDefault();
            control.focus();
            if (current && current.anchor === control) { closeCurrent(false); } else { openSelect(control); }
        }
    }, true);

    document.addEventListener("mousemove", function (e) {
        var t = e.target;
        if (t && t.classList && t.classList.contains("cd-date-input")) {
            var r = t.getBoundingClientRect();
            t.style.cursor = canPick(t) && e.clientX >= r.right - ICON_ZONE ? "pointer" : "";
        }
    }, true);

    document.addEventListener("keydown", function (e) {
        if (current) {
            if (e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
                closeCurrent(true);
            } else if (current.kind === "select") {
                selectKey(e, current);
                if (e.defaultPrevented) { e.stopPropagation(); }
            }
            return;
        }

        var t = e.target;
        if (!t) { return; }

        if (t.tagName === "SELECT" && canSelect(t)) {
            if (e.key === " " || e.key === "F4" || (e.altKey && (e.key === "ArrowDown" || e.key === "ArrowUp"))) {
                e.preventDefault();
                openSelect(t);
            }
        } else if (canPick(t)) {
            if (e.key === "F4" || (e.altKey && e.key === "ArrowDown")) {
                e.preventDefault();
                openCalendar(t._cdSource, t, false);
            }
        }
    }, true);

    window.addEventListener("scroll", function (e) {
        if (current && !current.panel.contains(e.target)) {
            window.requestAnimationFrame(function () { if (current) { place(current); } });
        }
    }, true);

    window.addEventListener("resize", function () { closeCurrent(false); });
    window.addEventListener("blur", function () { closeCurrent(false); });
})();