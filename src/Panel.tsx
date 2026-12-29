import { X } from "lucide-react";
import { createContext, useContext, useRef, useSyncExternalStore, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Popover, PopoverContent, PopoverDescription, PopoverTitle } from "@/components/ui/popover";

/** The same width as `lg:` in the styles, so the panels and the columns change together. No phone is this wide. */
export const wideScreen = window.matchMedia("(min-width: 64rem)");

function useWideScreen(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      wideScreen.addEventListener("change", onChange);
      return () => wideScreen.removeEventListener("change", onChange);
    },
    () => wideScreen.matches,
  );
}

type Shape = "drawer" | "box" | "window";
const PanelShape = createContext<Shape>("drawer");

type Props = {
  open: boolean;
  onClose: () => void;
  /**
   * On a wide screen, the panel is a box next to this element. Without this, it's a window in the middle.
   * It has to be the element, not a function that finds it, or an open box doesn't move to another element.
   */
  beside?: HTMLElement | null;
  children: ReactNode;
};

/** Holds choices or a form. It slides up from the bottom on a phone, where a thumb can reach it. */
export function Panel({ open, onClose, beside, children }: Props) {
  // A panel starts on itself, not on its first choice. A held Enter key then can't open it and change something.
  const popup = useRef<HTMLDivElement>(null);
  const start = { ref: popup, initialFocus: popup };
  const shape: Shape = !useWideScreen() ? "drawer" : beside !== undefined ? "box" : "window";
  const root = { open, onOpenChange: (next: boolean) => !next && onClose() };
  const contents = <PanelShape value={shape}>{children}</PanelShape>;

  switch (shape) {
    case "drawer":
      return (
        <Drawer {...root} showSwipeHandle>
          <DrawerContent {...start} className="mx-auto max-w-md">{contents}</DrawerContent>
        </Drawer>
      );
    case "box":
      return (
        <Popover {...root}>
          <PopoverContent
            {...start}
            anchor={beside}
            side="right"
            align="start"
            sideOffset={8}
            finalFocus={() => beside}
            className="max-h-(--available-height) w-80 gap-0 overflow-y-auto p-0 shadow-lg"
          >
            {contents}
            <Button variant="ghost" size="icon" className="absolute top-2 right-2" aria-label="Close" onClick={onClose}>
              <X />
            </Button>
          </PopoverContent>
        </Popover>
      );
    case "window":
      return (
        <Dialog {...root}>
          <DialogContent {...start} className="flex max-h-[calc(100dvh-4rem)] flex-col gap-0 p-0 sm:max-w-md">{contents}</DialogContent>
        </Dialog>
      );
  }
}

export function PanelHeader({ title, description, children }: { title: string; description: string; children?: ReactNode }) {
  const shape = useContext(PanelShape);
  if (shape === "drawer") {
    return (
      <DrawerHeader className="pb-4">
        <DrawerTitle className="text-lg">{title}</DrawerTitle>
        <DrawerDescription className="text-base">{description}</DrawerDescription>
        {children}
      </DrawerHeader>
    );
  }
  const [Title, Description] = shape === "box" ? [PopoverTitle, PopoverDescription] : [DialogTitle, DialogDescription];
  return (
    // The space on the right is for the close button.
    <header className="flex shrink-0 flex-col gap-1 p-4 pr-12">
      <Title className="text-base leading-snug font-medium">{title}</Title>
      <Description>{description}</Description>
      {children}
    </header>
  );
}

/** The buttons. A box or window has a close button in its corner, so only the drawer needs one here. */
export function PanelFooter({ children }: { children: ReactNode }) {
  if (useContext(PanelShape) !== "drawer") {
    return <footer className="flex shrink-0 flex-col gap-2 p-4 pt-0">{children}</footer>;
  }
  return (
    <DrawerFooter className="pb-[max(1rem,env(safe-area-inset-bottom))]">
      {children}
      <DrawerClose render={<Button variant="ghost" className="h-12 text-base" />}>Close</DrawerClose>
    </DrawerFooter>
  );
}
