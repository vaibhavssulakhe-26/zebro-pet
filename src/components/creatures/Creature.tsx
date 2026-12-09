"use client";

import type { CreatureState } from "@/lib/creature-state";
import Panda from "./Panda";
import Panther from "./Panther";

interface Props {
  species: "panda" | "panther";
  state: React.RefObject<CreatureState>;
  night: number;
  calm?: boolean;
  onClick?: () => void;
  getGroundY?: (x: number, z: number) => number;
}

export default function Creature({ species, ...rest }: Props) {
  return species === "panda" ? <Panda {...rest} /> : <Panther {...rest} />;
}
