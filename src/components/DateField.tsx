import { TextField, type TextFieldProps } from "./TextField.js";

export type DateFieldProps = Omit<TextFieldProps, "type">;

/** Native date input; the value is an ISO date string (yyyy-mm-dd). */
export function DateField(props: DateFieldProps): JSX.Element {
  return <TextField type="date" {...props} />;
}
