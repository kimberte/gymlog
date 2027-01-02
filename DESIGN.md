# Gym Log interface guide

Use the workout editor as the reference for new and updated screens. The shared tokens and interaction states live in app/design.css. Use GymIcon from app/components/GymIcon.tsx in client and server components.

- Put the current task first. Show shared instructions once and keep exceptions beside the relevant set or field.
- Keep short labels on actions like Swap, Rest and Save. Use icon buttons for familiar actions with a localized accessible name. Give toggles aria-expanded and pass the same boolean to the chevron's open prop.
- Use the existing theme palette and Poppins. Reserve strong orange for the primary action. Use quiet outlines for secondary actions, the shared tint for selected items and tabular numbers for changing stats.
- Make frequent actions easy to tap, aiming for 44px. Preserve visible keyboard focus, reduced motion and sufficient contrast in both themes.
- Check narrow mobile layouts, long Spanish labels, keyboard access, and light and dark modes. Preserve menu access, state and data when controls collapse.
