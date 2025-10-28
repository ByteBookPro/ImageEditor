import { format, parseISO } from "date-fns";

export function formatDate(value: string | null | undefined, pattern = "PP p") {
  if (!value) return "-";
  try {
    return format(parseISO(value), pattern);
  } catch (error) {
    return value;
  }
}
