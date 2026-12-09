# Answer Sheet (Android, fully offline)

Turns your answers into A4 PDF pages with a grid of boxes, like a lab-record cheat sheet.
Default: 4 rows × 5 columns of boxes per page, 10 pt bold text. Everything can be changed in the **Layout** tab.

## Try it on Windows first

```
node answer-sheet-app/preview-on-windows.js
```

Then open http://localhost:5178 in Edge or Chrome. Press F12 and then Ctrl+Shift+M to see it at phone size.
The **PDF** button opens the print window: choose **Save as PDF** to get the real file.
The screens are the same files that go into the APK (`app/src/main/assets/www`), so any change you make there shows up in both.

## How to use

- **Paste answers**: paste everything at once. A line starting with `#` after an empty line begins a new answer
  (so `# Method 1` comments inside code stay with their answer).
- Answers flow into the boxes in order; a long answer continues in the next box.
- Tap an answer (or a box in **Preview**) to edit it. Use the arrows to reorder.
- **PDF** → Android's print screen → choose **Save as PDF**.
- Several sheets can be kept (menu at the top left). They are saved only on the phone.

## Build the APK

GitHub Actions builds it on every push that changes `answer-sheet-app/`
(workflow "Build Answer Sheet app"); download `answer-sheet-apk` from the run.
