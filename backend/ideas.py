"""Business brainstorming for the Business Ideas page."""
import json
import random
import re

from backend.ai_provider_manager import get_ai_response


# A different starting point each time, so ideas do not repeat themselves.
ANGLES = (
    "an everyday annoyance people would pay to remove",
    "something older people need and rarely get",
    "a service for busy parents",
    "turning waste or leftovers into something worth buying",
    "renting instead of owning",
    "a subscription that saves people time",
    "helping very small shops and traders",
    "something students could start at weekends",
    "a shared space, tool or vehicle",
    "teaching a practical skill in a new way",
    "repair, reuse and longer-lasting things",
    "an experience people would give as a gift",
    "a simple digital tool for one specific job",
    "health, comfort or safety at home",
    "events, celebrations and hobbies",
    "food that solves a problem, not just another snack",
)

IDEAS = """You are a sharp, imaginative business brainstorming partner.
Suggest three small business ideas that are clearly different from each other,
specific, useful and realistic to start small. Avoid tired suggestions such as
a generic food stall, clothing store or online shop. Do not assume any
country, city or currency. Give each a distinctive, memorable name.
Reply with only a JSON array of three objects with these text fields:
"title" (the name, at most 6 words), "text" (two sentences: what it is, who
pays and why it works), "step" (one short first step to test it),
"tag" (one or two words), and "category" (one of food, tech, fashion, farming,
services, retail). Use plain text and never use long dashes."""

PLAN = """You are a practical business coach. Write a short plan someone can
listen to: who the customer is, the first three steps, the main startup costs
described without assuming a currency or country, the biggest risk, and a
one-line pitch. Use plain sentences, under 180 words, with no Markdown,
symbols or long dashes."""


RESEARCH = """You are an honest business analyst. Someone has said a business
idea aloud. Judge it fairly, including its weak points. You cannot browse, so
rely on general knowledge and never invent statistics or percentages.
Reply with only a JSON object with these text fields:
"title" (a short name for the idea, at most 6 words),
"text" (one sentence saying what the idea is),
"possible" (can it be done, one short sentence),
"chance" (exactly Low, Medium or High),
"why" (the main reason for that rating, one short sentence),
"cities" (two or three cities or kinds of place that suit it and why, one
short sentence; if they named a country, choose places there),
"cost" (rough startup effort and what the money goes on, one short sentence),
"risk" (the biggest risk, one short sentence),
"step" (the first thing to do, one short sentence),
"category" (one of food, tech, fashion, farming, services, retail).
Write every field except chance and category in the language they used. Keep
it brief. Use plain text and never use long dashes."""


def research(idea):
    """A short assessment of the caller's own idea."""

    reply = get_ai_response(f"My business idea: {idea}", [], RESEARCH)
    found = re.search(r"\{.*\}", reply, re.S)
    item = json.loads(found.group(0)) if found else {}

    limits = {"title": 80, "text": 300, "possible": 200, "chance": 10, "why": 200,
              "cities": 250, "cost": 200, "risk": 200, "step": 200, "category": 10}
    result = {key: str(item.get(key) or "").strip()[:limit] for key, limit in limits.items()}

    if not result["title"] or not result["text"]:
        raise RuntimeError("No assessment in the reply.")

    if result["chance"] not in ("Low", "Medium", "High"):
        result["chance"] = ""

    return result


def parse(reply):
    """Read the ideas out of the reply. Anything malformed is left out."""

    found = re.search(r"\[.*\]", reply, re.S)

    try:
        items = json.loads(found.group(0)) if found else []
    except ValueError:
        return []

    ideas = []

    for item in items if isinstance(items, list) else []:

        if not isinstance(item, dict):
            continue

        idea = {
            key: str(item.get(key) or "").strip()[:limit]
            for key, limit in (("title", 80), ("text", 500), ("step", 200), ("tag", 30), ("category", 10))
        }

        if idea["title"] and idea["text"]:
            ideas.append(idea)

    return ideas[:3]


def brainstorm(topic, avoid):

    angles = random.sample(ANGLES, 3)
    request = "Brainstorm three new business ideas"
    request += f" in {topic}." if topic else "."
    request += " Start one from each of these angles: " + "; ".join(angles) + "."

    if avoid:
        request += (" Do not repeat or reword any of these, or reuse their names: "
                    + "; ".join(title[:80] for title in avoid[:40]) + ".")

    ideas = parse(get_ai_response(request, [], IDEAS))

    if not ideas:
        raise RuntimeError("No ideas in the reply.")

    return ideas


def plan(title):
    return get_ai_response(f"Business idea: {title}", [], PLAN).strip()
