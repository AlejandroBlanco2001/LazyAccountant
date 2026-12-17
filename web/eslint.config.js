import js from "@eslint/js";
import tseslint from "typescript-eslint";
import reactHooks from "eslint-plugin-react-hooks";

// Convention: component tests select elements by data-testid (or a class for
// table rows), never by visible text. Enforced below for test files.
const TEXT_QUERIES = [
  "getByText",
  "getAllByText",
  "queryByText",
  "queryAllByText",
  "findByText",
  "findAllByText",
];

export default tseslint.config(
  { ignores: ["dist"] },
  {
    files: ["**/*.{ts,tsx}"],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    plugins: { "react-hooks": reactHooks },
    rules: reactHooks.configs.recommended.rules,
  },
  {
    files: ["**/*.test.{ts,tsx}"],
    rules: {
      "no-restricted-properties": [
        "error",
        ...TEXT_QUERIES.map((property) => ({
          property,
          message:
            "Avoid *ByText queries — select by data-testid (getByTestId), or by class for table rows.",
        })),
      ],
    },
  },
);
