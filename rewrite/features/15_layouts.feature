Feature: Save and restore a layout of the sheets

  Scenario: Save where the sheets are
    Given I am on the Sheets panel
    When I press "Save layout" and pick one of three slots
    Then the places of the sheets are kept with the project, not what is drawn on them

  Scenario: Put them back
    Given one slot is saved
    When I press "Restore layout"
    Then the sheets go back to where they were, as one step of Undo
    And sheets made since lie in a row underneath, unless they lie on another sheet

  Scenario: Choose between slots
    Given more than one slot is saved
    When I press "Restore layout"
    Then I see a small map of each and pick one

  Scenario: A folded sheet keeps its place
    Given a sheet is folded to its name
    When I add a sheet or press "Spread"
    Then nothing is put where the folded sheet would open
