import { useState } from "react";
import { TextField } from "@/registry/bases/audio-ui/elements/text-field";

export default function TextFieldDemo() {
  const [name, setName] = useState("Lead vocal");
  return (
    <div className="grid w-full max-w-xs gap-1.5">
      <TextField label="Track" onValueChange={setName} value={name} />
      <TextField label="Preset" placeholder="Untitled" />
      <TextField
        defaultValue="Double the chorus, keep the verse dry."
        label="Notes"
        multiline
      />
    </div>
  );
}
