Feature: About a project

  Scenario: Look at what a project is
    Given I am signed in and open Projects, About
    Then I see about how large the project is
    And when it was last changed, from which device and IP address
    And what is recorded of AI use, or "None recorded"

  Scenario: Name this device
    Given I open Projects, About
    When I type a name under "This device"
    Then later changes from here are noted under that name
