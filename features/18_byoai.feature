Feature: Bring your own AI
  The page stays a viewer: it sends no drawing anywhere. The person's own AI reads their copy and proposes parts.

  Scenario: Give my AI a prompt
    Given a project is open, signed in or not
    When I press "Bring your own AI" in Build with AI, paste a share link to my saved copy and press "Copy the prompt"
    Then the prompt names AI.md, my link and the project, and carries the drawings when they are small
    And nothing is sent anywhere by the page

  Scenario: Take the AI's changes back
    When I press "Take the AI's changes" and give its answer, a changes file, a link to one, or a .vellum copy it wrote
    Then the page asks before anything comes in
    And the parts come in as proposals, to accept or turn down one by one
    And parts that would not build are named and left out

  Scenario: A link from my AI
    When I open an address ending #take=<link> or #open=<link>
    Then the page asks before it fetches the file
    And its parts come in as proposals in the project they were made for

  Scenario: A copy of a project that is not on this device
    When the file is a copy of another project
    Then it is offered as a project of its own
