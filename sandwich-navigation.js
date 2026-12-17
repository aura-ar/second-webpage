"use strict";

const nudgeStorageKey = "sandwichExperimentNudge";
const legacyNudgeStorageKey = "sandwichExperimentCondition";
const validNudges = ["1", "2", "3", "4", "5"];
const nudgePages = {
    "1": "anchoring.html",
    "2": "warning.html",
    "3": "social-influence.html",
    "4": "default.html",
    "5": "emotional.html"
};

let savedNudge = null;
try {
    savedNudge = localStorage.getItem(nudgeStorageKey);
    if (!validNudges.includes(savedNudge)) {
        savedNudge = localStorage.getItem(legacyNudgeStorageKey);
    }
} catch (error) {
    console.error("Could not read the saved nudge page for back navigation.", error);
}

const fromIndex = new URLSearchParams(window.location.search).get("from") === "index";
const returnPage = fromIndex ? "index.html" : nudgePages[savedNudge] || "index.html";
document.querySelectorAll('a[href="index.html"]').forEach(link => {
    link.href = returnPage;
});
