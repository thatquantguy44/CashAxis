# 0003 · Constraint engine and portfolio mandates · Specification

[Tasks](tasks.md) · [Roadmap](roadmap.md) · [Handoff](handoff.md)

## Decision and scope

Treasury analysts can restrict or penalize exposures while retaining the initial liquidity, maturity, budget and position limits. Scope covers snapshot rules in LP, MIP and continuous QP. Exclusions include nested expressions, industry taxonomy mapping and regulatory interpretation.

## Requirements

| ID | Observable behavior |
| --- | --- |
| R01 | Apply named hard ceilings and floors to the portfolio, an explicit fund list or a snapshot predicate. |
| R02 | Price optional soft violations and reconcile each penalty independently of solver slack variables. |
| R03 | Reject ambiguous inputs and individually impossible hard limits. Preserve results when no rules are present. |
| R04 | Expose the rule editor, group selection, filters, soft penalties and current results in the terminal and reports. |

## Data and interfaces

The optional config.rules array defaults to empty. Each rule has a unique name, key (numeric snapshot field or __weight), op (>= or <=), finite limit, soft flag and positive penalty rate for soft rules. The optional funds array contains exact as-of IDs. An empty array means all. Optional when combines a snapshot key, op and finite limit. Both filters must match. Changing the date reevaluates membership.

For a soft 40% ceiling on fund B when its yield is at least 2 percentage points, set the rules array as follows. If the screen leaves no matching fund, the model stops for review.

```json
[
  {
    "name": "Higher yielding B",
    "key": "__weight",
    "funds": ["B"],
    "when": {"key": "yield", "op": ">=", "limit": 2},
    "op": "<=",
    "limit": 40,
    "soft": true,
    "penalty": 0.005
  }
]
```

Result.mandates contains the total score deduction and one detail per rule in request order. The detail records name, operator, limit, actual, signed slack, nonnegative violation, score penalty and soft flag.

## Behavior and design

For eligible i, sum target weight times field value. The measure is a contribution to the entire portfolio, with no group rescaling. For __weight use 100 times selected weight. A 30% holding contributes 30 percentage points to exposure and 1.2 points to weighted yield if its yield is 4%. A soft exposure ceiling of 20 with rate 0.01 deducts 0.10 score units. The solver minimizes negative score plus one linear cost per nonnegative excess or shortfall variable and any other enabled costs. Scale the violation variable by the largest absolute coefficient, floored at one, and scale its price correspondingly. This keeps the QP auxiliary variables near weight scale while preserving the original score units.

## Controls and failure modes

Use numeric indices in LP text. Reject unknown funds, unmatched filters, invalid operators and nonfinite coefficients. Check hard attainable ranges under budget and cap before solving. Other limits can further shrink these ranges. Combined infeasibility remains the solver's decision. Recompute actuals and signed slack in source units at target weights. Throw on hard breaches above 1e−6. Soft penalties apply to raw violations. Keep data local.

## Acceptance criteria

| ID | Requirements | Reproducible check and expected result |
| --- | --- | --- |
| AC01 | R01 | With raw yields 1 and 2 and otherwise nonbinding limits, a 40% cap on the higher fund binds in LP and MIP. A filtered floor applies to the intersection. |
| AC02 | R02 | A 40% soft ceiling on the higher fund priced at 0.005 per point leaves 100% there in LP with a 0.30 penalty. A stronger price returns to the ceiling. Reconcile QP independently. |
| AC03 | R03 | Reject unmatched selections and named impossible hard rules. Check empty rules and deliberate post-solve breach. |
| AC04 | R04 | In QP after liquidation, cap Linden Prime at 10% for yields at least 2. Expect a binding constraint. Soften it at 0.00001 and observe a penalty. Set the filter threshold to 999 and require an empty-scope error. |

## Rollout and open decisions

Opt in on synthetic portfolios. The analyst chooses rule units and prices. A future review can evaluate joint conflict diagnosis and multiple predicate clauses.
