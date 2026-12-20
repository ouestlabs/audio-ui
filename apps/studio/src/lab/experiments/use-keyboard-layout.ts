import { useEffect, useState } from "react";
import { keyboardLayout } from "@/lib/models/trigger/computer-keys";

/** The page's keyboard layout, once the browser tells it: the letter each key writes, by its place. */
export function useKeyboardLayout() {
  const [layout, setLayout] = useState<ReadonlyMap<string, string>>();
  useEffect(() => {
    let gone = false;
    keyboardLayout().then((found) => {
      if (!gone) {
        setLayout(found);
      }
    });
    return () => {
      gone = true;
    };
  }, []);
  return layout;
}
