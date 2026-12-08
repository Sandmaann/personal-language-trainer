import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { List, ListItem } from './List';

describe('List', () => {
  it('keeps list semantics without bullets', () => {
    render(
      <List>
        <ListItem>水</ListItem>
        <ListItem>火</ListItem>
      </List>,
    );

    expect(screen.getByRole('list')).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });
});
