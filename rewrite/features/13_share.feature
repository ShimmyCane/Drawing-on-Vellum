Feature: Share a project by link

  Scenario: Update a link
    Given I have made a link and then changed the project
    When I press "Update" beside the link and say yes
    Then the same address shows the project as it is now
    And the old copy is removed

  Scenario: Make a link
    Given I am signed in, under Projects, Share project
    When I agree that the link is not secure and press "Make a share link"
    Then I get an address that shows a copy of the project to someone who is not signed in
    And recordings, spoken words and notes are not in it

  Scenario: Look at a shared copy
    When someone opens the address
    Then the project is shown as "View only"
    And nothing they do is saved or sent

  Scenario: Track and revoke
    Then each link says when it was made and how often it was opened
    When I revoke it, or delete the project
    Then the address shows nothing any more
