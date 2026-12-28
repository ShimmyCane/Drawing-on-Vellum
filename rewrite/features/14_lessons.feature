# Tests: test_wall.js, smoke_lessons.js
Feature: Learning wood framing on the drawing table
  As a student I frame a wall, see it in 3-D and in drawings, and learn why each piece is there.

  Scenario: S1 A visitor starts a lesson without losing anything
    Given I am not signed in and have drawn on the example
    When I open Lessons, under Settings, and start "Frame the window"
    Then a new project shows an elevation, a 3-D view and a section
    And the plates and studs stand, and the opening is dashed
    And my earlier drawing is still in its own project

  Scenario: S2 Frame the window
    When I pick each piece and tap where it goes
    Then it snaps into place in the elevation, the section and 3-D
    And the checklist ticks each rule and says why
    And when all pass the lesson says it is done

  Scenario: S3 A wrong place is not praised
    When I put a jack where the king belongs
    Then the checklist does not tick it
    And it is named as a piece that no rule wants

  Scenario: S4 A tap that cannot work says why
    When I put a piece where one already stands, or far from the opening
    Then nothing is added and one sentence says why

  Scenario: S5 Taking a piece out and undo
    Given I have put in two pieces
    When I take one out, and then press Undo
    Then it is back, and the checklist agrees with what is shown

  Scenario: S6 Meet the wall
    When I am asked for the header and tap it in 3-D or on the elevation
    Then it is highlighted and named, with its job
    And a wrong part says what it is and lets me try again

  Scenario: S7 Look closer
    When I tap a part in 3-D and hide it
    Then it is gone from 3-D and the drawings until I show all
    And turning the view picks nothing

  Scenario: S8 Find the mistake
    Given a wall with one thing wrong
    When I tap the wrong part
    Then I am told why it is wrong and get the next wall

  Scenario: S9 Come back later
    Given I finished a step
    When I close the page and open it again
    Then the lesson, its pieces and my progress are still there

  Scenario: S10 Ask for help without an account
    When I press "Copy question for AI"
    Then the assignment, what stands and what is not yet right are on the clipboard

  Scenario: S11 On a phone
    Then I can look, turn and read the lesson, and nothing overlaps or scrolls sideways
