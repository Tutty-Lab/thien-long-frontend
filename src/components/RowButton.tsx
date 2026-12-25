import type { ComponentProps } from 'react';

/** A whole list row as one button: its look comes from the list, not from shadcn's round button. */
export const RowButton = (props: ComponentProps<'button'>) => <button type="button" {...props}/>;
