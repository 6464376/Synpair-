import Event from '@/event/Event'


class PlayStatEvent extends Event {
  stat_changed() {
    this.emit('stat_changed')
  }
}


type EventMethods = Omit<EventType, keyof Event>


declare class EventType extends PlayStatEvent {
  on<K extends keyof EventMethods>(event: K, listener: EventMethods[K]): any
  off<K extends keyof EventMethods>(event: K, listener: EventMethods[K]): any
}

type PlayStatEventTypes = Omit<EventType, keyof Omit<Event, 'on' | 'off'>>


export const event: PlayStatEventTypes = new PlayStatEvent()
