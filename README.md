# Splitify

Split a restaurant bill from a photo. You upload a receipt, it reads the items and prices, and you assign each item to a person in chat to see who owes what.

![Splitify showing a parsed receipt and a per-person split](docs/screenshot.png)

_Screenshot uses made-up sample data._

This is a prototype.

## The problem

Splitting a bill by hand is slow and error-prone: you type items into a calculator, try to remember who had what, and still have to split tax and tip fairly.

## How it works

1. You upload a photo of the receipt.
2. A Gemini vision model reads the image and returns the items, prices, subtotal, tax, and tip as structured JSON.
3. You assign items to people using a chat box (for example, "give the pasta to Sam"). A Gemini model turns that into assignments.
4. It totals each person's share, splitting tax and tip across what they ordered.

## Key product decisions

- **Photo in, structured data out.** The receipt is parsed into a fixed JSON shape, so the rest of the app works with clean data instead of free text.
- **Assign by chat.** You split the bill in plain language instead of tapping through a grid.
- **Fair tax and tip.** Tax and tip are split in proportion to each person's share of the subtotal, so you pay tax and tip on what you actually ordered, not an even split.

## Run it locally

Prerequisites: Node.js.

1. Install dependencies:
   ```bash
   npm install
   ```
2. Set your Gemini API key. Copy `.env.example` to `.env.local` and set `GEMINI_API_KEY`.
3. Run the app:
   ```bash
   npm run dev
   ```
   Open http://localhost:3000.

## Status and limits

- Prototype, generated and then extended from an AI Studio starter.
- Receipt reading depends on the model and the photo. A blurry or unusual receipt can be misread, so check the parsed items before trusting the totals.
- Needs a Gemini API key to do anything; there is no offline mode.
- Stack: React, TypeScript, Vite, Tailwind CSS, Google Gemini (`@google/genai`).
