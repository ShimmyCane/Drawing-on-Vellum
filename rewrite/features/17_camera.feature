Feature: Camera angles inside a design

  Scenario: Stand a camera on a plan
    Given a plan, or a sheet not defined yet that a plan is drawn on
    When I press Add camera
    Then a camera and its target dot are in the middle of the plan
    And a 3-D view named "Camera 1" is beside it, looking from the one to the other
    And one Undo takes both away

  Scenario: Aim it on the plan
    When I drag the camera or its target dot with a finger, Pencil or mouse
    Then the lines of what it sees move with it, and the view follows
    And one drag is one step of Undo

  Scenario: Set the heights on an elevation
    Given a front or side elevation
    Then it shows the camera and the target at their heights
    When I drag one up, down or along
    Then the view follows
    And upright lines stay upright: the camera never tips

  Scenario: Lens and heights
    Given a camera's view is in use
    Then I can set the Lens from 12 to 85 mm, and see the degrees of view
    And I can type the Eye height and the Target height

  Scenario: The view is deleted
    Then its camera is no longer shown on any sheet
