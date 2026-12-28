Feature: Favourite commands on the bar of a sheet

  Scenario: The sheet in use has a bar of commands
    Given a sheet is in use
    Then its name bar has up to four command buttons, with Fold still at the right end
    And a sheet too narrow for them shows fewer, or Fold alone
    And the other sheets show Fold alone

  Scenario: What I do after clicking a sheet comes to the front
    Given counting is on
    When I click a sheet and, within ten seconds, run a command
    Then that command is noted as following a click
    And the commands noted most often are on the bar the next time a sheet is chosen
    And the order does not change while the same sheet stays in use

  Scenario: Counting is off
    Given "Count what I use" is off
    Then the bar has Hide or Show, Rename, Duplicate and Full screen, as far as each can be done

  Scenario: Press one
    When I press a button on the bar
    Then the command runs on the sheet in use
    And dragging from the same place still moves the sheet
