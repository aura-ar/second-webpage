"use strict";

(() => {
    const nudgeStorageKey = "sandwichExperimentNudge";
    const legacyNudgeStorageKey = "sandwichExperimentCondition";
    const sandwichStorageKey = "sandwichExperimentSandwich";
    const banditUrlStorageKey = "sandwichBanditWebSocketUrl";
    const nudgePages = {
        "1": "anchoring.html",
        "2": "warning.html",
        "3": "social-influence.html",
        "4": "default.html",
        "5": "emotional.html"
    };
    const sandwiches = [
        {
            id: "prawn",
            name: "Prawn Mayo",
            alt: "Prawn Mayo",
            image: "Images/Prawnx3.png",
            href: "PrawnMayo.html",
            allergens: "Wheat, Barley, Oatmeal, Crustaceans, Mustard, Egg"
        },
        {
            id: "egg",
            name: "Egg & Watercress",
            alt: "Egg and Watercress",
            image: "Images/EggCress.png",
            href: "EggCress.html",
            allergens: "Wheat, Barley, Oatmeal, Mustard, Egg"
        },
        {
            id: "blt",
            name: "BLT (Bacon, Lettuce, Tomato)",
            alt: "BLT",
            image: "Images/BLT.png",
            href: "BLT.html",
            allergens: "Wheat, Barley, Mustard, Egg"
        },
        {
            id: "cheese",
            name: "Cheese & Red Onion",
            alt: "Cheese and Red Onion",
            image: "Images/CheesenOnion.png",
            href: "CheesenOnion.html",
            allergens: "Wheat, Barley, Oatmeal, Mustard, Egg, Milk"
        },
        {
            id: "chicken",
            name: "Chicken & Beechwood Smoked Bacon",
            alt: "Chicken and Beechwood Smoked Bacon",
            image: "Images/ChickenBacon.png",
            href: "ChickenBacon.html",
            allergens: "Wheat, Barley, Oatmeal, Mustard, Egg"
        }
    ];
    const validNudges = Object.keys(nudgePages);
    const validSandwiches = sandwiches.map(sandwich => sandwich.id);
    const currentNudge = document.body.dataset.nudgeValue;
    const banditStatus = document.getElementById("bandit-status");
    const connectBanditButton = document.getElementById("connect-bandit");
    const disconnectBanditButton = document.getElementById("disconnect-bandit");
    const banditUrlInput = document.getElementById("bandit-url");
    let banditSocket = null;

    function renderMenu() {
        const menu = document.getElementById("sandwich-menu");
        if (!menu) return;

        sandwiches.forEach(sandwich => {
            const card = document.createElement("div");
            card.className = "food-item";
            card.dataset.sandwich = sandwich.id;

            const link = document.createElement("a");
            link.href = currentNudge ? sandwich.href : `${sandwich.href}?from=index`;
            link.className = "food-image-link";

            const image = document.createElement("img");
            image.src = sandwich.image;
            image.width = 200;
            image.height = 200;
            image.alt = sandwich.alt;
            link.appendChild(image);
            card.appendChild(link);

            const foodText = document.createElement("div");
            foodText.className = "food-text";
            const name = document.createElement("h3");
            name.textContent = sandwich.name;
            foodText.appendChild(name);

            const allergens = document.createElement("p");
            allergens.className = "allergens";
            const label = document.createElement("strong");
            label.textContent = "Main Allergens:";
            allergens.appendChild(label);
            allergens.appendChild(document.createTextNode(` ${sandwich.allergens}.`));
            foodText.appendChild(allergens);
            card.appendChild(foodText);
            menu.appendChild(card);
        });
    }

    function normalizeSandwich(value) {
        if (typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= sandwiches.length) {
            return sandwiches[value - 1].id;
        }
        return typeof value === "string" && validSandwiches.includes(value) ? value : null;
    }

    function normalizeNudge(value) {
        if (typeof value !== "string" && typeof value !== "number") return null;
        const nudge = String(value);
        return validNudges.includes(nudge) ? nudge : null;
    }

    function updateAnchoringNudge(sandwichId) {
        const nudge = document.getElementById("anchoring-nudge");
        if (!nudge) return;

        const data = window.sandwichEnvironmentalData;
        const metrics = [
            { key: "carbon", wording: "produces {percent}% less carbon emissions than our highest-emission sandwich" },
            { key: "land", wording: "uses {percent}% less land than our highest land-use sandwich" },
            { key: "water", wording: "uses {percent}% less water than our highest water-use sandwich" },
            { key: "eutrophication", wording: "has a {percent}% lower eutrophication impact than our highest-impact sandwich" }
        ];

        for (const metric of metrics) {
            const values = validSandwiches.map(id => data?.[id]?.[metric.key]);
            if (values.some(value => typeof value !== "number" || !Number.isFinite(value) || value < 0)) {
                nudge.hidden = true;
                console.error(`Invalid environmental ${metric.key} data for the anchoring nudge.`);
                return;
            }

            const maximum = Math.max(...values);
            const percent = maximum > 0 ? Math.round((1 - data[sandwichId][metric.key] / maximum) * 100) : 0;
            if (percent > 0) {
                nudge.querySelector("h2").textContent =
                    `Our ${data[sandwichId].name} ${metric.wording.replace("{percent}", percent)}.`;
                nudge.hidden = false;
                return;
            }
        }

        nudge.hidden = true;
        console.error(`No positive environmental comparison is available for ${sandwichId}.`);
    }

    function applySandwich(sandwichId) {
        document.querySelectorAll(".food-item").forEach(card => {
            const link = card.querySelector("a[href]");
            const cardId = card.dataset.sandwich ||
                sandwiches.find(sandwich => sandwich.href === link?.getAttribute("href"))?.id;
            card.classList.toggle("bandit-selected", currentNudge !== "1" && cardId === sandwichId);
        });

        updateAnchoringNudge(sandwichId);

        const chart = document.querySelector(".environmental-chart");
        if (chart) {
            chart.dataset.reference = sandwichId;
            if (window.renderEnvironmentalCharts) window.renderEnvironmentalCharts();
        }
    }

    function connectToBandit() {
        let parsedUrl;
        try {
            parsedUrl = new URL(banditUrlInput.value.trim());
        } catch (error) {
            banditStatus.textContent = "Enter a valid WebSocket URL.";
            return;
        }

        if (!["ws:", "wss:"].includes(parsedUrl.protocol)) {
            banditStatus.textContent = "The URL must use ws:// or wss://.";
            return;
        }

        try {
            localStorage.setItem(banditUrlStorageKey, parsedUrl.href);
        } catch (error) {
            banditStatus.textContent = "This browser cannot save the server URL for page changes.";
            return;
        }

        if (banditSocket) banditSocket.close();

        try {
            const socket = new WebSocket(parsedUrl.href);
            banditSocket = socket;
            connectBanditButton.disabled = true;
            disconnectBanditButton.disabled = false;
            banditStatus.textContent = "Connecting to bandit…";

            socket.addEventListener("open", () => {
                if (banditSocket === socket) {
                    banditStatus.textContent = "Connected. Waiting for sandwich and nudge signals.";
                }
            });

            socket.addEventListener("message", event => {
                if (banditSocket !== socket) return;

                let signal;
                try {
                    signal = JSON.parse(event.data);
                } catch (error) {
                    banditStatus.textContent = "Ignored a message that was not valid JSON.";
                    return;
                }

                if (!signal || typeof signal !== "object" || Array.isArray(signal)) {
                    banditStatus.textContent = "Ignored an invalid signal message.";
                    return;
                }

                if (signal.type === "sandwich") {
                    const sandwich = normalizeSandwich(signal.value);
                    if (!sandwich) {
                        banditStatus.textContent = "Ignored an invalid sandwich signal.";
                        return;
                    }

                    if (currentNudge) applySandwich(sandwich);
                    try {
                        localStorage.setItem(sandwichStorageKey, sandwich);
                        banditStatus.textContent = `Selected ${sandwiches.find(item => item.id === sandwich).name}.`;
                    } catch (error) {
                        banditStatus.textContent = "Received the sandwich signal, but could not save it in this browser.";
                    }
                    return;
                }

                if (signal.type === "nudge") {
                    const nudge = normalizeNudge(signal.value);
                    if (!nudge) {
                        banditStatus.textContent = "Ignored an invalid nudge signal; expected a value from 1 to 5.";
                        return;
                    }

                    try {
                        localStorage.setItem(nudgeStorageKey, nudge);
                    } catch (error) {
                        banditStatus.textContent = "Could not save the nudge signal in this browser.";
                        return;
                    }

                    if (nudge !== currentNudge) {
                        window.location.replace(nudgePages[nudge]);
                        return;
                    }

                    banditStatus.textContent = `Nudge ${nudge} is active.`;
                    return;
                }

                banditStatus.textContent = "Ignored an unknown signal type; expected nudge or sandwich.";
            });

            socket.addEventListener("error", () => {
                if (banditSocket === socket) {
                    banditStatus.textContent = "Connection error. Check that the bandit server is running.";
                }
            });

            socket.addEventListener("close", event => {
                if (banditSocket === socket) {
                    banditSocket = null;
                    connectBanditButton.disabled = false;
                    disconnectBanditButton.disabled = true;
                    banditStatus.textContent = event.wasClean
                        ? "Disconnected."
                        : "Connection lost. Check the bandit server and reconnect.";
                }
            });
        } catch (error) {
            banditSocket = null;
            connectBanditButton.disabled = false;
            disconnectBanditButton.disabled = true;
            banditStatus.textContent = "Could not open the WebSocket connection. Check the URL and browser support.";
        }
    }

    function resetExperiment() {
        try {
            localStorage.removeItem(nudgeStorageKey);
            localStorage.removeItem(legacyNudgeStorageKey);
            localStorage.removeItem(sandwichStorageKey);
        } catch (error) {
            console.error("Could not clear the saved experiment selection.", error);
        }
        window.location.replace("index.html");
    }

    renderMenu();
    const startExperimentButton = document.getElementById("start-experiment");
    if (startExperimentButton) {
        startExperimentButton.addEventListener("click", () => {
            const nudge = document.getElementById("nudge-selector").value;
            const errorMessage = document.getElementById("setup-error");
            errorMessage.hidden = true;

            if (!validNudges.includes(nudge)) {
                errorMessage.textContent = "Please choose a nudge page first.";
                errorMessage.hidden = false;
                return;
            }

            try {
                localStorage.setItem(nudgeStorageKey, nudge);
            } catch (error) {
                errorMessage.textContent = "This browser cannot save the nudge page. Check its storage settings.";
                errorMessage.hidden = false;
                return;
            }
            window.location.replace(nudgePages[nudge]);
        });
    }

    connectBanditButton.addEventListener("click", connectToBandit);
    disconnectBanditButton.addEventListener("click", () => {
        const socket = banditSocket;
        banditSocket = null;
        connectBanditButton.disabled = false;
        disconnectBanditButton.disabled = true;
        if (socket) socket.close();
        banditStatus.textContent = "Disconnected.";
    });

    let tapCount = 0;
    let lastTapTime = 0;
    document.querySelectorAll(".page-header h1").forEach(heading => {
        heading.addEventListener("click", () => {
            const now = Date.now();
            tapCount = now - lastTapTime < 1000 ? tapCount + 1 : 1;
            lastTapTime = now;
            if (tapCount >= 5) resetExperiment();
        });
    });

    let savedNudge = null;
    try {
        savedNudge = localStorage.getItem(nudgeStorageKey);
        if (!validNudges.includes(savedNudge)) {
            savedNudge = localStorage.getItem(legacyNudgeStorageKey);
        }
        const savedUrl = localStorage.getItem(banditUrlStorageKey);
        const savedSandwich = normalizeSandwich(localStorage.getItem(sandwichStorageKey));
        if (savedUrl) banditUrlInput.value = savedUrl;
        if (currentNudge && savedSandwich) applySandwich(savedSandwich);
    } catch (error) {
        banditStatus.textContent = "Could not restore saved experiment selections in this browser.";
    }

    if (currentNudge && validNudges.includes(savedNudge) && savedNudge !== currentNudge) {
        window.location.replace(nudgePages[savedNudge]);
        return;
    }

    if (currentNudge) connectToBandit();
})();
