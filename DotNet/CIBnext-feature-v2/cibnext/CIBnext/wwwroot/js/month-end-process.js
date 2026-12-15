/* Month End Process */
(function () {
    "use strict";

    var form = document.getElementById("monthEndForm");

    if (!form) {
        return;
    }

    var tokenInput = form.querySelector('input[name="__RequestVerificationToken"]');
    var token = tokenInput ? tokenInput.value : "";

    var rows = Array.prototype.slice.call(
        document.querySelectorAll(".month-end-table tbody tr[data-step]")
    );
    var startAllButton = document.getElementById("btnStartAll");
    var running = false;

    function setStatus(row, state, text) {
        var cell = row.querySelector(".me-status");
        cell.dataset.state = state;
        cell.textContent = text;
    }

    // A finished step stays locked; everything is locked while a step runs.
    function refreshButtons() {
        var allDone = true;

        rows.forEach(function (row) {
            var done = row.dataset.done === "true";
            row.querySelector(".me-start").disabled = running || done;

            if (!done) {
                allDone = false;
            }
        });

        if (startAllButton) {
            startAllButton.disabled = running || allDone;
        }
    }

    // Returns { ok: true/false, message: "..." }
    async function runStep(row) {
        setStatus(row, "processing", "Processing...");

        try {
            var response = await fetch(
                window.location.pathname + "?handler=" + encodeURIComponent(row.dataset.step),
                {
                    method: "POST",
                    credentials: "same-origin",
                    headers: {
                        "RequestVerificationToken": token,
                        "X-Requested-With": "XMLHttpRequest"
                    }
                }
            );

            if (response.redirected) {
                setStatus(row, "error", "Session expired");
                return { ok: false, message: "Your session has expired. Please log in again." };
            }

            if (!response.ok) {
                throw new Error("HTTP " + response.status);
            }

            var data = await response.json();

            if (data && data.success) {
                row.dataset.done = "true";
                setStatus(row, "done", data.message || "Done.");
                return { ok: true, message: data.message };
            }

            var message = (data && data.message) || "Error!";
            setStatus(row, "error", message);
            return { ok: false, message: message };
        } catch (error) {
            setStatus(row, "error", "Request failed");
            return { ok: false, message: "The request could not be completed. Please try again." };
        }
    }

    async function runOne(row) {
        if (running) {
            return;
        }

        running = true;
        refreshButtons();

        await runStep(row);

        running = false;
        refreshButtons();
    }

    async function runAll() {
        if (running) {
            return;
        }

        running = true;
        refreshButtons();

        for (var i = 0; i < rows.length; i++) {
            if (rows[i].dataset.done === "true") {
                continue;
            }

            var result = await runStep(rows[i]);

            // stop at the first failed step; its message stays in the Status column
            if (!result.ok) {
                break;
            }
        }

        running = false;
        refreshButtons();
    }

    rows.forEach(function (row) {
        row.querySelector(".me-start").addEventListener("click", function () {
            runOne(row);
        });
    });

    if (startAllButton) {
        startAllButton.addEventListener("click", runAll);
    }

    refreshButtons();
})();